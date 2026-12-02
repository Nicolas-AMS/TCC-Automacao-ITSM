CREATE TABLE agente_vinculos (
  codigo_hash CHAR(64) PRIMARY KEY,
  usuario_id INT NOT NULL,
  expira_em DATETIME NOT NULL,
  usado_em DATETIME,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE agentes_dispositivos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  nome VARCHAR(150) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  ultimo_acesso DATETIME,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE coletas_hardware (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chamado_id INT NOT NULL UNIQUE,
  usuario_id INT NOT NULL,
  agente_id INT,
  status ENUM('pendente', 'coletando', 'concluida', 'falhou') NOT NULL DEFAULT 'pendente',
  tentativas INT NOT NULL DEFAULT 0,
  solicitado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  iniciado_em DATETIME,
  concluido_em DATETIME,
  mensagem_erro VARCHAR(500),
  FOREIGN KEY (chamado_id) REFERENCES chamados(id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
  FOREIGN KEY (agente_id) REFERENCES agentes_dispositivos(id)
);
