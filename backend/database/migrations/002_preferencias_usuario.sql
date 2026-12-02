ALTER TABLE usuarios
  ADD COLUMN preferencia_idioma ENUM('pt-BR', 'en') NOT NULL DEFAULT 'pt-BR',
  ADD COLUMN preferencia_tema ENUM('claro', 'escuro') NOT NULL DEFAULT 'claro';
