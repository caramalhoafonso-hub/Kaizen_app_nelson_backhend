const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /api/stocks — listar movimentações (com filtros opcionais)
router.get('/', async (req, res) => {
  try {
    const { materia_prima_id, data_inicio, data_fim, tipo } = req.query;
    const params = [];
    const conditions = [];

    if (materia_prima_id) {
      params.push(materia_prima_id);
      conditions.push(`s.materia_prima_id = $${params.length}`);
    }
    if (data_inicio) {
      params.push(data_inicio);
      conditions.push(`s.data >= $${params.length}`);
    }
    if (data_fim) {
      params.push(data_fim + ' 23:59:59');
      conditions.push(`s.data <= $${params.length}`);
    }
    if (tipo === 'entrada') {
      conditions.push('s.quer_reduzir = FALSE');
    } else if (tipo === 'saida') {
      conditions.push('s.quer_reduzir = TRUE');
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    const query = `
      SELECT
        s.id,
        s.materia_prima_id,
        mp.descricao,
        mp.largura,
        mp.comprimento,
        mp.espessura,
        s.quer_reduzir,
        s.quantidade,
        s.data,
        s.observacao
      FROM stocks s
      JOIN materia_prima mp ON mp.id = s.materia_prima_id
      ${where}
      ORDER BY s.data DESC
    `;

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao listar movimentações' });
  }
});

// GET /api/stocks/dashboard — estatísticas para o dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const [totais, alertas, movimentos_hoje, recentes] = await Promise.all([
      db.query('SELECT COUNT(*) AS total FROM materia_prima'),
      db.query(`
        SELECT COUNT(*) AS total
        FROM materia_prima
        WHERE estoque_minimo > 0 AND quantidade <= estoque_minimo
      `),
      db.query(`
        SELECT COUNT(*) AS total
        FROM stocks
        WHERE DATE(data) = CURRENT_DATE
      `),
      db.query(`
        SELECT
          s.id, s.quer_reduzir, s.quantidade, s.data,
          mp.descricao, mp.largura, mp.comprimento, mp.espessura
        FROM stocks s
        JOIN materia_prima mp ON mp.id = s.materia_prima_id
        ORDER BY s.data DESC
        LIMIT 10
      `),
    ]);

    const alertas_lista = await db.query(`
      SELECT id, descricao, largura, comprimento, espessura, quantidade, estoque_minimo, estoque_maximo
      FROM materia_prima
      WHERE estoque_minimo > 0 AND quantidade <= estoque_minimo
      ORDER BY descricao ASC
    `);

    res.json({
      total_materiais: parseInt(totais.rows[0].total),
      total_alertas: parseInt(alertas.rows[0].total),
      movimentos_hoje: parseInt(movimentos_hoje.rows[0].total),
      recentes: recentes.rows,
      alertas: alertas_lista.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao carregar dashboard' });
  }
});

// POST /api/stocks — registar movimentação
router.post('/', async (req, res) => {
  const client = await db.connect();
  try {
    const { materia_prima_id, quer_reduzir, quantidade, observacao } = req.body;

    if (!materia_prima_id || quantidade == null || quer_reduzir == null) {
      return res.status(400).json({ error: 'materia_prima_id, quer_reduzir e quantidade são obrigatórios' });
    }
    if (parseFloat(quantidade) <= 0) {
      return res.status(400).json({ error: 'A quantidade deve ser maior que zero' });
    }

    await client.query('BEGIN');

    // Verificar se matéria-prima existe e obter quantidade atual
    const mp = await client.query('SELECT * FROM materia_prima WHERE id = $1 FOR UPDATE', [materia_prima_id]);
    if (mp.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Matéria-prima não encontrada' });
    }

    const atual = parseFloat(mp.rows[0].quantidade);
    const qtd = parseFloat(quantidade);

    if (quer_reduzir && qtd > atual) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `Stock insuficiente. Stock actual: ${atual.toFixed(3)}, quantidade pedida: ${qtd.toFixed(3)}`
      });
    }

    // Inserir movimentação
    const stock = await client.query(
      `INSERT INTO stocks (materia_prima_id, quer_reduzir, quantidade, observacao)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [materia_prima_id, quer_reduzir, qtd, observacao || null]
    );

    // Atualizar quantidade em materia_prima
    const novaQtd = quer_reduzir ? atual - qtd : atual + qtd;
    await client.query(
      'UPDATE materia_prima SET quantidade = $1 WHERE id = $2',
      [novaQtd, materia_prima_id]
    );

    await client.query('COMMIT');

    res.status(201).json({
      movimento: stock.rows[0],
      nova_quantidade: novaQtd,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro ao registar movimentação' });
  } finally {
    client.release();
  }
});

module.exports = router;
