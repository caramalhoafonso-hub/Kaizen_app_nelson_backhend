const express = require('express');
const router = express.Router();
const db = require('../db');
const QRCode = require('qrcode');

// GET /api/materia-prima — listar todas
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = 'SELECT * FROM materia_prima';
    const params = [];
    if (search) {
      query += ' WHERE descricao ILIKE $1';
      params.push(`%${search}%`);
    }
    query += ' ORDER BY descricao ASC';
    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao listar matérias-primas' });
  }
});

// GET /api/materia-prima/:id — obter uma
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query('SELECT * FROM materia_prima WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Matéria-prima não encontrada' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao obter matéria-prima' });
  }
});

// POST /api/materia-prima — criar
router.post('/', async (req, res) => {
  try {
    const { descricao, largura, comprimento, espessura, quantidade, estoque_minimo, estoque_maximo } = req.body;

    if (!descricao || largura == null || comprimento == null || espessura == null) {
      return res.status(400).json({ error: 'descricao, largura, comprimento e espessura são obrigatórios' });
    }

    const result = await db.query(
      `INSERT INTO materia_prima (descricao, largura, comprimento, espessura, quantidade, estoque_minimo, estoque_maximo)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [descricao, largura, comprimento, espessura, quantidade || 0, estoque_minimo || 0, estoque_maximo || 0]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Já existe uma matéria-prima com essa combinação de descrição, largura, comprimento e espessura' });
    }
    console.error(err);
    res.status(500).json({ error: 'Erro ao criar matéria-prima' });
  }
});

// PUT /api/materia-prima/:id — atualizar
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { descricao, largura, comprimento, espessura, quantidade, estoque_minimo, estoque_maximo } = req.body;

    if (!descricao || largura == null || comprimento == null || espessura == null) {
      return res.status(400).json({ error: 'descricao, largura, comprimento e espessura são obrigatórios' });
    }

    const result = await db.query(
      `UPDATE materia_prima
       SET descricao=$1, largura=$2, comprimento=$3, espessura=$4,
           quantidade=$5, estoque_minimo=$6, estoque_maximo=$7
       WHERE id=$8 RETURNING *`,
      [descricao, largura, comprimento, espessura, quantidade, estoque_minimo, estoque_maximo, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Matéria-prima não encontrada' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Já existe uma matéria-prima com essa combinação de campos' });
    }
    console.error(err);
    res.status(500).json({ error: 'Erro ao atualizar matéria-prima' });
  }
});

// DELETE /api/materia-prima/:id — apagar
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query('DELETE FROM materia_prima WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Matéria-prima não encontrada' });
    }
    res.json({ message: 'Matéria-prima eliminada com sucesso' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao eliminar matéria-prima' });
  }
});

// GET /api/materia-prima/:id/qrcode — gerar QR Code em base64
router.get('/:id/qrcode', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query('SELECT * FROM materia_prima WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Matéria-prima não encontrada' });
    }
    const payload = `MATERIA_PRIMA:${id}`;
    const qrDataUrl = await QRCode.toDataURL(payload, { width: 300, margin: 2 });
    res.json({ qrcode: qrDataUrl, material: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao gerar QR Code' });
  }
});

module.exports = router;
