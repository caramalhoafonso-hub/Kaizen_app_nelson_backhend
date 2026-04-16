const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = require('./db');
const materiaPrimaRoutes = require('./routes/materiaPrima');
const stocksRoutes = require('./routes/stocks');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Rotas
app.use('/api/materia-prima', materiaPrimaRoutes);
app.use('/api/stocks', stocksRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Inicializar base de dados e arrancar servidor
async function initDB() {
  try {
    const sql = fs.readFileSync(
      path.join(__dirname, 'migrations', '001_initial.sql'),
      'utf8'
    );
    await pool.query(sql);
    console.log('Base de dados inicializada com sucesso.');
  } catch (err) {
    console.error('Erro ao inicializar base de dados:', err.message);
    throw err;
  }
}

async function start() {
  try {
    await initDB();
    app.listen(PORT, () => {
      console.log(`Servidor a correr em http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Falha ao arrancar o servidor:', err.message);
    process.exit(1);
  }
}

start();
