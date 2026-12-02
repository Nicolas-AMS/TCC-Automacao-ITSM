ALTER TABLE chamados
  ADD COLUMN numero_usuario INT NULL AFTER usuario_id;

UPDATE chamados AS c
JOIN (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY usuario_id ORDER BY id) AS numero_usuario
  FROM chamados
) AS numeracao ON numeracao.id = c.id
SET c.numero_usuario = numeracao.numero_usuario;

ALTER TABLE chamados
  MODIFY COLUMN numero_usuario INT NOT NULL,
  ADD UNIQUE KEY uq_chamados_usuario_numero (usuario_id, numero_usuario);
