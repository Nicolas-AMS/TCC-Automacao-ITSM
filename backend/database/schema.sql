-- Banco de dados do sistema ITSM
CREATE DATABASE IF NOT EXISTS tcc_itsm CHARACTER SET utf8mb4;
USE tcc_itsm;

CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  preferencia_idioma ENUM('pt-BR', 'en') NOT NULL DEFAULT 'pt-BR',
  preferencia_tema ENUM('claro', 'escuro') NOT NULL DEFAULT 'claro',
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE solicitacoes_contato (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL,
  telefone VARCHAR(30),
  empresa VARCHAR(150),
  assunto VARCHAR(150) NOT NULL,
  mensagem TEXT NOT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE solicitacoes_contato (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL,
  telefone VARCHAR(30),
  empresa VARCHAR(150),
  assunto VARCHAR(150) NOT NULL,
  mensagem TEXT NOT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categorias (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE chamados (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  numero_usuario INT NOT NULL,
  titulo VARCHAR(200) NOT NULL,
  resumo TEXT,
  categoria VARCHAR(100),
  prioridade ENUM('Baixa', 'Media', 'Alta', 'Critica') DEFAULT 'Media',
  status ENUM('Aberto', 'Em andamento', 'Concluido') DEFAULT 'Aberto',
  ticket_externo_id VARCHAR(100),
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
  UNIQUE KEY uq_chamados_usuario_numero (usuario_id, numero_usuario)
);

CREATE TABLE conversas_ia (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chamado_id INT NOT NULL,
  autor ENUM('usuario', 'ia') NOT NULL,
  mensagem TEXT NOT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (chamado_id) REFERENCES chamados(id)
);

CREATE TABLE dados_tecnicos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chamado_id INT,
  cpu JSON,
  ram JSON,
  disco JSON,
  rede JSON,
  sistema JSON,
  processos JSON,
  coletado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (chamado_id) REFERENCES chamados(id)
);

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

CREATE TABLE diagnosticos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chamado_id INT NOT NULL,
  categoria VARCHAR(100),
  prioridade VARCHAR(50),
  possiveis_causas JSON,
  possiveis_solucoes JSON,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (chamado_id) REFERENCES chamados(id)
);

CREATE TABLE relatorios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chamado_id INT NOT NULL,
  conteudo TEXT,
  gerado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (chamado_id) REFERENCES chamados(id)
);

CREATE TABLE historico_chamado (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chamado_id INT NOT NULL,
  alterado_por INT,
  status_anterior VARCHAR(50),
  status_novo VARCHAR(50),
  alterado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (chamado_id) REFERENCES chamados(id),
  FOREIGN KEY (alterado_por) REFERENCES usuarios(id)
);
