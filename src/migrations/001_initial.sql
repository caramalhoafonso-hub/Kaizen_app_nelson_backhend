-- Tabela de Matéria-Prima
CREATE TABLE IF NOT EXISTS materia_prima (
  id          SERIAL PRIMARY KEY,
  descricao   VARCHAR(255) NOT NULL,
  largura     DECIMAL(10, 3) NOT NULL,
  comprimento DECIMAL(10, 3) NOT NULL,
  espessura   DECIMAL(10, 3) NOT NULL,
  quantidade  DECIMAL(10, 3) NOT NULL DEFAULT 0,
  estoque_minimo DECIMAL(10, 3) NOT NULL DEFAULT 0,
  estoque_maximo DECIMAL(10, 3) NOT NULL DEFAULT 0,
  criado_em   TIMESTAMP DEFAULT NOW(),
  atualizado_em TIMESTAMP DEFAULT NOW(),
  CONSTRAINT uq_materia_prima UNIQUE (descricao, largura, comprimento, espessura)
);

-- Tabela de Stocks (movimentações)
CREATE TABLE IF NOT EXISTS stocks (
  id               SERIAL PRIMARY KEY,
  materia_prima_id INTEGER NOT NULL REFERENCES materia_prima(id) ON DELETE CASCADE,
  quer_reduzir     BOOLEAN NOT NULL DEFAULT FALSE,
  quantidade       DECIMAL(10, 3) NOT NULL CHECK (quantidade > 0),
  data             TIMESTAMP DEFAULT NOW(),
  observacao       TEXT
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_stocks_materia_prima_id ON stocks(materia_prima_id);
CREATE INDEX IF NOT EXISTS idx_stocks_data ON stocks(data);

-- Função para atualizar atualizado_em automaticamente
CREATE OR REPLACE FUNCTION update_atualizado_em()
RETURNS TRIGGER AS $$
BEGIN
  NEW.atualizado_em = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger na tabela materia_prima
DROP TRIGGER IF EXISTS trg_materia_prima_atualizado_em ON materia_prima;
CREATE TRIGGER trg_materia_prima_atualizado_em
BEFORE UPDATE ON materia_prima
FOR EACH ROW
EXECUTE FUNCTION update_atualizado_em();
