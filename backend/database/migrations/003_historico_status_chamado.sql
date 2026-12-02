ALTER TABLE historico_chamado
  ADD COLUMN alterado_por INT NULL,
  ADD CONSTRAINT fk_historico_chamado_usuario
    FOREIGN KEY (alterado_por) REFERENCES usuarios(id);
