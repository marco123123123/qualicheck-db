/* =====================================================================
   QualiCheck - 03_consultas.sql
   Consultas, vistas, funciones, procedimientos almacenados y triggers
   SGBD: Microsoft SQL Server 2022 (probado en 2025) | Base de datos: QualiCheckDB
   Modelo sin bucles: la empresa, la etapa y los responsables se obtienen
   recorriendo el único camino de relaciones (Lote -> LineaProduccion -> Planta -> Empresa;
   ResultadoCriterio -> CriterioCalidad -> Etapa).
   Cada integrante implementa tres (3) elementos. Ejecutar después de 02_carga.sql.
   ===================================================================== */
USE QualiCheckDB;
GO

/* =====================================================================
   DIAZ VALLE, MATHIAS ALEJANDRO
   ===================================================================== */

-- C01. Lotes cuya tasa de unidades defectuosas supera el promedio general (subconsulta)
-- Propósito: identificar los lotes más problemáticos para priorizar su revisión (RF19).
SELECT l.codigoLote, p.nombreProducto, l.estadoLote,
       dl.unidadesDefectuosas, ml.unidadesInspeccionadas,
       CAST(100.0 * dl.unidadesDefectuosas / ml.unidadesInspeccionadas AS DECIMAL(6,2)) AS tasaDefectos
FROM Lote l
JOIN Producto p ON p.idProducto = l.idProducto
JOIN (SELECT idLote, SUM(cantidadMuestra) AS unidadesInspeccionadas
      FROM Inspeccion GROUP BY idLote) ml ON ml.idLote = l.idLote
JOIN (SELECT i.idLote, SUM(d.cantidadAfectada) AS unidadesDefectuosas
      FROM DefectoInspeccion d JOIN Inspeccion i ON i.idInspeccion = d.idInspeccion
      GROUP BY i.idLote) dl ON dl.idLote = l.idLote
WHERE 100.0 * dl.unidadesDefectuosas / ml.unidadesInspeccionadas >
      (SELECT 100.0 * SUM(cantidadAfectada) / (SELECT SUM(cantidadMuestra) FROM Inspeccion)
       FROM DefectoInspeccion)
ORDER BY tasaDefectos DESC;
GO

-- C02. Función escalar: tasa de defectos (%) de un lote
-- Propósito: reutilizar el cálculo de la tasa de defectos en reportes y procedimientos.
CREATE OR ALTER FUNCTION dbo.fn_TasaDefectosLote (@idLote INT)
RETURNS DECIMAL(6,2)
AS
BEGIN
    DECLARE @muestra INT, @defectuosas INT;
    SELECT @muestra = SUM(cantidadMuestra) FROM Inspeccion WHERE idLote = @idLote;
    SELECT @defectuosas = SUM(d.cantidadAfectada)
    FROM DefectoInspeccion d
    JOIN Inspeccion i ON i.idInspeccion = d.idInspeccion
    WHERE i.idLote = @idLote;
    IF @muestra IS NULL OR @muestra = 0
        RETURN NULL;
    RETURN CAST(100.0 * ISNULL(@defectuosas, 0) / @muestra AS DECIMAL(6,2));
END;
GO
SELECT codigoLote, estadoLote, dbo.fn_TasaDefectosLote(idLote) AS tasaDefectos
FROM Lote
ORDER BY tasaDefectos DESC;
GO

-- C03. Procedimiento: reporte de defectos por línea de producción y tipo de defecto
-- Propósito: mostrar qué líneas concentran más defectos en un periodo (HAVING, subconsulta y manejo de errores).
CREATE OR ALTER PROCEDURE dbo.usp_ReporteDefectosPorLinea
    @fechaInicio DATE,
    @fechaFin    DATE,
    @minUnidades INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @fechaInicio IS NULL OR @fechaFin IS NULL OR @fechaInicio > @fechaFin
            THROW 50001, 'El rango de fechas no es válido.', 1;
        IF @minUnidades < 1
            THROW 50002, 'El mínimo de unidades debe ser mayor que cero.', 1;

        SELECT lp.nombreLinea, td.nombreDefecto, td.severidadDefecto,
               COUNT(*)                AS vecesDetectado,
               SUM(d.cantidadAfectada) AS unidadesAfectadas,
               CAST(100.0 * SUM(d.cantidadAfectada) /
                    (SELECT SUM(d2.cantidadAfectada)
                     FROM DefectoInspeccion d2
                     JOIN Inspeccion i2 ON i2.idInspeccion = d2.idInspeccion
                     WHERE CAST(i2.fechaInspeccion AS DATE) BETWEEN @fechaInicio AND @fechaFin) AS DECIMAL(5,2)) AS porcentajeDelPeriodo
        FROM DefectoInspeccion d
        JOIN TipoDefecto td     ON td.idTipoDefecto = d.idTipoDefecto
        JOIN Inspeccion i       ON i.idInspeccion = d.idInspeccion
        JOIN Lote l             ON l.idLote = i.idLote
        JOIN LineaProduccion lp ON lp.idLineaProduccion = l.idLineaProduccion
        WHERE CAST(i.fechaInspeccion AS DATE) BETWEEN @fechaInicio AND @fechaFin
        GROUP BY lp.nombreLinea, td.nombreDefecto, td.severidadDefecto
        HAVING SUM(d.cantidadAfectada) >= @minUnidades
        ORDER BY unidadesAfectadas DESC;
    END TRY
    BEGIN CATCH
        SELECT ERROR_NUMBER() AS numeroError, ERROR_MESSAGE() AS mensajeError;
    END CATCH
END;
GO
EXEC dbo.usp_ReporteDefectosPorLinea @fechaInicio = '2026-08-01', @fechaFin = '2026-11-30', @minUnidades = 5;
EXEC dbo.usp_ReporteDefectosPorLinea @fechaInicio = '2026-12-01', @fechaFin = '2026-11-01';  -- error controlado
GO

/* =====================================================================
   MENDOZA HERBAS, BRAYAN ANDERSON
   ===================================================================== */

-- C04. Capacidad instalada por empresa: plantas, líneas activas y lotes producidos
-- Propósito: dar al administrador una vista general de cada empresa registrada (RF01, RF02).
SELECT e.razonSocial,
       COUNT(DISTINCT pl.idPlanta)                                              AS plantas,
       COUNT(DISTINCT CASE WHEN lp.estadoLinea = 'Activa' THEN lp.idLineaProduccion END) AS lineasActivas,
       COUNT(DISTINCT l.idLote)                                                 AS lotesProducidos,
       ISNULL(SUM(l.cantidadUnidades), 0)                                       AS unidadesProducidas
FROM Empresa e
LEFT JOIN Planta pl          ON pl.idEmpresa = e.idEmpresa
LEFT JOIN LineaProduccion lp ON lp.idPlanta = pl.idPlanta
LEFT JOIN Lote l             ON l.idLineaProduccion = lp.idLineaProduccion
GROUP BY e.razonSocial
ORDER BY unidadesProducidas DESC;
GO

-- C05. Vista: resumen de inspecciones por planta
-- Propósito: simplificar los reportes por planta para supervisores y gerentes (RF19).
CREATE OR ALTER VIEW dbo.vw_ResumenInspeccionesPorPlanta
AS
SELECT pl.idPlanta, pl.nombrePlanta, e.razonSocial,
       COUNT(i.idInspeccion)                                                 AS inspecciones,
       SUM(CASE WHEN i.resultadoInspeccion = 'Conforme'    THEN 1 ELSE 0 END) AS conformes,
       SUM(CASE WHEN i.resultadoInspeccion = 'Observado'   THEN 1 ELSE 0 END) AS observadas,
       SUM(CASE WHEN i.resultadoInspeccion = 'No conforme' THEN 1 ELSE 0 END) AS noConformes
FROM Planta pl
JOIN Empresa e          ON e.idEmpresa = pl.idEmpresa
JOIN LineaProduccion lp ON lp.idPlanta = pl.idPlanta
JOIN Lote l             ON l.idLineaProduccion = lp.idLineaProduccion
JOIN Inspeccion i       ON i.idLote = l.idLote
GROUP BY pl.idPlanta, pl.nombrePlanta, e.razonSocial;
GO
SELECT nombrePlanta, razonSocial, inspecciones, noConformes,
       CAST(100.0 * noConformes / inspecciones AS DECIMAL(5,2)) AS porcentajeNoConforme
FROM dbo.vw_ResumenInspeccionesPorPlanta
ORDER BY porcentajeNoConforme DESC;
GO

-- C06. Procedimiento: registrar un empleado validando rol, nombres y DNI
-- Propósito: dar de alta usuarios del sistema evitando datos inválidos (RF04).
CREATE OR ALTER PROCEDURE dbo.usp_RegistrarEmpleado
    @nombreRol  VARCHAR(50),
    @nombres    VARCHAR(80),
    @apellidos  VARCHAR(80),
    @dni        CHAR(8),
    @correo     VARCHAR(100) = NULL,
    @telefono   VARCHAR(15)  = NULL,
    @idEmpleado INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        DECLARE @idRol INT = (SELECT idRol FROM Rol WHERE nombreRol = @nombreRol);
        IF LTRIM(RTRIM(ISNULL(@nombres, ''))) = '' OR LTRIM(RTRIM(ISNULL(@apellidos, ''))) = ''
            THROW 50010, 'Los nombres y apellidos son obligatorios.', 1;
        IF @idRol IS NULL
            THROW 50011, 'El rol indicado no existe.', 1;
        IF EXISTS (SELECT 1 FROM Empleado WHERE dniEmpleado = @dni)
            THROW 50012, 'Ya existe un empleado con ese DNI.', 1;
        IF @correo IS NOT NULL AND @correo NOT LIKE '%_@_%._%'
            THROW 50013, 'El correo no tiene un formato válido.', 1;

        INSERT INTO Empleado (idRol, nombresEmpleado, apellidosEmpleado, dniEmpleado, correoEmpleado, telefonoEmpleado)
        VALUES (@idRol, @nombres, @apellidos, @dni, @correo, @telefono);
        SET @idEmpleado = SCOPE_IDENTITY();
        SELECT 'Empleado registrado' AS mensaje, @idEmpleado AS idEmpleado;
    END TRY
    BEGIN CATCH
        SET @idEmpleado = NULL;
        SELECT ERROR_NUMBER() AS numeroError, ERROR_MESSAGE() AS mensajeError;
    END CATCH
END;
GO
DECLARE @nuevo INT;
EXEC dbo.usp_RegistrarEmpleado 'Operario', 'Kevin', 'Huamán Rojas', '47788990', NULL, '987650011', @nuevo OUTPUT;
EXEC dbo.usp_RegistrarEmpleado 'Operario', 'Kevin', 'Huamán Rojas', '47788990', NULL, NULL, @nuevo OUTPUT;  -- DNI duplicado
GO

/* =====================================================================
   LULE GIL, DARWIN
   ===================================================================== */

-- C07. Procedimiento: historial completo de un lote (RF15)
-- Propósito: devolver en una sola llamada el lote, sus inspecciones con resultados, defectos y acciones.
CREATE OR ALTER PROCEDURE dbo.usp_HistorialLote
    @codigoLote VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @idLote INT = (SELECT idLote FROM Lote WHERE codigoLote = @codigoLote);
    IF @idLote IS NULL
    BEGIN
        RAISERROR('No existe un lote con el código %s.', 16, 1, @codigoLote);
        RETURN;
    END;

    SELECT l.codigoLote, p.nombreProducto, lp.nombreLinea, l.cantidadUnidades, l.fechaFabricacion,
           l.estadoLote, l.supervisorDecision AS decididoPor, l.fechaDecision
    FROM Lote l
    JOIN Producto p ON p.idProducto = l.idProducto
    JOIN LineaProduccion lp ON lp.idLineaProduccion = l.idLineaProduccion
    WHERE l.idLote = @idLote;

    SELECT et.nombreEtapa, i.fechaInspeccion, i.resultadoInspeccion, c.nombreCriterio,
           COALESCE(CAST(r.valorMedido AS VARCHAR(20)), r.valorObservado) AS valor,
           r.valorMinimoEsperado, r.valorMaximoEsperado,
           CASE r.cumpleCriterio WHEN 1 THEN 'Cumple' ELSE 'No cumple' END AS evaluacion
    FROM Inspeccion i
    JOIN ResultadoCriterio r ON r.idInspeccion = i.idInspeccion
    JOIN CriterioCalidad c ON c.idCriterioCalidad = r.idCriterioCalidad
    JOIN Etapa et ON et.idEtapa = c.idEtapa
    WHERE i.idLote = @idLote
    ORDER BY et.numeroOrden, c.nombreCriterio;

    SELECT td.nombreDefecto, td.severidadDefecto, d.cantidadAfectada,
           a.descripcionAccion, a.estadoAccion, a.fechaLimite
    FROM Inspeccion i
    JOIN DefectoInspeccion d ON d.idInspeccion = i.idInspeccion
    JOIN TipoDefecto td ON td.idTipoDefecto = d.idTipoDefecto
    LEFT JOIN AccionCorrectiva a ON a.idDefectoInspeccion = d.idDefectoInspeccion
    WHERE i.idLote = @idLote;
END;
GO
DECLARE @codigo VARCHAR(20) = (SELECT TOP 1 codigoLote FROM Lote WHERE estadoLote = 'Rechazado' ORDER BY idLote);
EXEC dbo.usp_HistorialLote @codigoLote = @codigo;
GO

-- C08. Criterios de calidad que más se incumplen por producto (HAVING)
-- Propósito: detectar qué parámetro falla con mayor frecuencia para ajustar el proceso (RF08, RF10).
SELECT p.nombreProducto, c.nombreCriterio, et.nombreEtapa,
       COUNT(*)                                            AS evaluaciones,
       SUM(CASE WHEN r.cumpleCriterio = 0 THEN 1 ELSE 0 END) AS incumplimientos
FROM ResultadoCriterio r
JOIN CriterioCalidad c ON c.idCriterioCalidad = r.idCriterioCalidad
JOIN Etapa et          ON et.idEtapa = c.idEtapa
JOIN Inspeccion i      ON i.idInspeccion = r.idInspeccion
JOIN Lote l            ON l.idLote = i.idLote
JOIN Producto p        ON p.idProducto = l.idProducto
GROUP BY p.nombreProducto, c.nombreCriterio, et.nombreEtapa
HAVING SUM(CASE WHEN r.cumpleCriterio = 0 THEN 1 ELSE 0 END) >= 2
ORDER BY incumplimientos DESC;
GO

-- C09. Función con valor de tabla: inspecciones realizadas en un rango de fechas
-- Propósito: reutilizar el filtro por periodo en cualquier consulta o reporte (RF09).
CREATE OR ALTER FUNCTION dbo.fn_InspeccionesPorRango (@desde DATE, @hasta DATE)
RETURNS TABLE
AS
RETURN (
    SELECT i.idInspeccion, l.codigoLote, p.nombreProducto, et.nombreEtapa,
           e.nombresEmpleado + ' ' + e.apellidosEmpleado AS inspector,
           i.fechaInspeccion, i.cantidadMuestra, i.resultadoInspeccion
    FROM Inspeccion i
    JOIN Lote l      ON l.idLote = i.idLote
    JOIN Producto p  ON p.idProducto = l.idProducto
    JOIN Empleado e  ON e.idEmpleado = i.idEmpleado
    OUTER APPLY (SELECT TOP 1 et2.nombreEtapa          -- la etapa se obtiene de los criterios evaluados
                 FROM ResultadoCriterio r
                 JOIN CriterioCalidad c ON c.idCriterioCalidad = r.idCriterioCalidad
                 JOIN Etapa et2 ON et2.idEtapa = c.idEtapa
                 WHERE r.idInspeccion = i.idInspeccion) et
    WHERE CAST(i.fechaInspeccion AS DATE) BETWEEN @desde AND @hasta
);
GO
SELECT resultadoInspeccion, COUNT(*) AS inspecciones
FROM dbo.fn_InspeccionesPorRango('2026-10-01', '2026-10-31')
GROUP BY resultadoInspeccion;
GO

/* =====================================================================
   MEDINA CCAICO, DIEGO SADAM
   ===================================================================== */

-- C10. Procedimiento con cursor: semáforo de calidad por producto
-- Propósito: recorrer cada producto, calcular su tasa de no conformidad y clasificarlo (cursor, IF-ELSE y manejo de errores).
CREATE OR ALTER PROCEDURE dbo.usp_SemaforoCalidadProductos
    @umbralAlerta  DECIMAL(5,2) = 10.00,
    @umbralCritico DECIMAL(5,2) = 25.00
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @reporte TABLE (producto VARCHAR(120), inspecciones INT, noConformes INT, tasa DECIMAL(5,2), semaforo VARCHAR(10));
    DECLARE @idProducto INT, @nombre VARCHAR(120), @total INT, @nc INT, @tasa DECIMAL(5,2);

    BEGIN TRY
        IF @umbralAlerta >= @umbralCritico
            THROW 50020, 'El umbral de alerta debe ser menor que el umbral crítico.', 1;

        DECLARE cur_productos CURSOR LOCAL FAST_FORWARD FOR
            SELECT idProducto, nombreProducto FROM Producto ORDER BY idProducto;
        OPEN cur_productos;
        FETCH NEXT FROM cur_productos INTO @idProducto, @nombre;
        WHILE @@FETCH_STATUS = 0
        BEGIN
            SELECT @total = COUNT(*),
                   @nc    = SUM(CASE WHEN i.resultadoInspeccion = 'No conforme' THEN 1 ELSE 0 END)
            FROM Inspeccion i
            JOIN Lote l ON l.idLote = i.idLote
            WHERE l.idProducto = @idProducto;

            IF @total = 0
                INSERT INTO @reporte VALUES (@nombre, 0, 0, NULL, 'Sin datos');
            ELSE
            BEGIN
                SET @tasa = CAST(100.0 * @nc / @total AS DECIMAL(5,2));
                IF @tasa >= @umbralCritico
                    INSERT INTO @reporte VALUES (@nombre, @total, @nc, @tasa, 'Rojo');
                ELSE IF @tasa >= @umbralAlerta
                    INSERT INTO @reporte VALUES (@nombre, @total, @nc, @tasa, 'Ámbar');
                ELSE
                    INSERT INTO @reporte VALUES (@nombre, @total, @nc, @tasa, 'Verde');
            END;
            FETCH NEXT FROM cur_productos INTO @idProducto, @nombre;
        END;
        CLOSE cur_productos;
        DEALLOCATE cur_productos;

        SELECT * FROM @reporte ORDER BY tasa DESC;
    END TRY
    BEGIN CATCH
        IF CURSOR_STATUS('local', 'cur_productos') >= 0
        BEGIN
            CLOSE cur_productos;
            DEALLOCATE cur_productos;
        END;
        SELECT ERROR_NUMBER() AS numeroError, ERROR_MESSAGE() AS mensajeError;
    END CATCH
END;
GO
EXEC dbo.usp_SemaforoCalidadProductos;
EXEC dbo.usp_SemaforoCalidadProductos @umbralAlerta = 30, @umbralCritico = 20;  -- error controlado
GO

-- C11. Productos sin inspecciones en los últimos 30 días (NOT EXISTS)
-- Propósito: alertar al supervisor sobre productos que se fabrican sin control reciente.
SELECT p.codigoProducto, p.nombreProducto, cat.nombreCategoria,
       (SELECT MAX(i.fechaInspeccion)
        FROM Inspeccion i JOIN Lote l ON l.idLote = i.idLote
        WHERE l.idProducto = p.idProducto) AS ultimaInspeccion
FROM Producto p
JOIN Categoria cat ON cat.idCategoria = p.idCategoria
WHERE NOT EXISTS (SELECT 1
                  FROM Inspeccion i
                  JOIN Lote l ON l.idLote = i.idLote
                  WHERE l.idProducto = p.idProducto
                    AND i.fechaInspeccion >= DATEADD(DAY, -30, SYSDATETIME()))
ORDER BY ultimaInspeccion;
GO

-- C12. Ranking de inspectores por cantidad de inspecciones y hallazgos (funciones de ventana)
-- Propósito: medir la carga de trabajo de los operarios y su tasa de hallazgos.
SELECT e.nombresEmpleado + ' ' + e.apellidosEmpleado AS inspector, emp.razonSocial,
       COUNT(*) AS inspecciones,
       SUM(CASE WHEN i.resultadoInspeccion <> 'Conforme' THEN 1 ELSE 0 END) AS conHallazgos,
       RANK() OVER (PARTITION BY emp.idEmpresa ORDER BY COUNT(*) DESC)   AS puestoEnEmpresa
FROM Inspeccion i
JOIN Empleado e         ON e.idEmpleado = i.idEmpleado
JOIN Lote l             ON l.idLote = i.idLote                    -- la empresa se obtiene
JOIN LineaProduccion lp ON lp.idLineaProduccion = l.idLineaProduccion   -- por el lote inspeccionado
JOIN Planta pl          ON pl.idPlanta = lp.idPlanta
JOIN Empresa emp        ON emp.idEmpresa = pl.idEmpresa
GROUP BY e.nombresEmpleado, e.apellidosEmpleado, emp.idEmpresa, emp.razonSocial
ORDER BY emp.razonSocial, puestoEnEmpresa;
GO

/* =====================================================================
   SALCEDO MEZA, CRISTOFER JUAN
   ===================================================================== */

-- C13. Trigger histórico: registra cada cambio de estado de un lote en HistorialEstadoLote
-- Propósito: conservar la trazabilidad de quién y cuándo cambió el estado del lote (RF13).
-- Copia el nombre del supervisor desde Lote.supervisorDecision (sin relación con Empleado).
CREATE OR ALTER TRIGGER dbo.TR_Lote_HistorialEstado
ON dbo.Lote
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO HistorialEstadoLote (idLote, estadoAnterior, estadoNuevo, responsableCambio)
    SELECT i.idLote, d.estadoLote, i.estadoLote, i.supervisorDecision
    FROM inserted i
    LEFT JOIN deleted d ON d.idLote = i.idLote
    WHERE d.idLote IS NULL                 -- lote nuevo
       OR d.estadoLote <> i.estadoLote;    -- cambio de estado
END;
GO

-- C14. Procedimiento: aprobar o rechazar un lote con validaciones y transacción
-- Propósito: aplicar las reglas de negocio de la decisión del supervisor (RF13); dispara el trigger C13.
CREATE OR ALTER PROCEDURE dbo.usp_DecidirLote
    @idLote     INT,
    @idEmpleado INT,
    @decision   VARCHAR(10)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        DECLARE @estado VARCHAR(10), @rol VARCHAR(50), @supervisor VARCHAR(160);
        SELECT @estado = estadoLote FROM Lote WHERE idLote = @idLote;
        SELECT @rol = r.nombreRol, @supervisor = e.nombresEmpleado + ' ' + e.apellidosEmpleado
        FROM Empleado e JOIN Rol r ON r.idRol = e.idRol
        WHERE e.idEmpleado = @idEmpleado;

        IF @estado IS NULL
            THROW 50030, 'El lote no existe.', 1;
        IF @estado <> 'Pendiente'
            THROW 50031, 'El lote ya tiene una decisión registrada.', 1;
        IF @rol IS NULL OR @rol <> 'Supervisor de calidad'
            THROW 50032, 'Solo un supervisor de calidad puede decidir sobre el lote.', 1;
        IF @decision NOT IN ('Aprobado', 'Rechazado')
            THROW 50033, 'La decisión debe ser Aprobado o Rechazado.', 1;
        IF @decision = 'Aprobado' AND EXISTS (SELECT 1 FROM Inspeccion
                                              WHERE idLote = @idLote AND resultadoInspeccion = 'No conforme')
            THROW 50034, 'No se puede aprobar un lote con inspecciones no conformes.', 1;
        IF @decision = 'Aprobado' AND NOT EXISTS (SELECT 1 FROM Inspeccion i
                                                  JOIN ResultadoCriterio r ON r.idInspeccion = i.idInspeccion
                                                  JOIN CriterioCalidad c ON c.idCriterioCalidad = r.idCriterioCalidad
                                                  JOIN Etapa et ON et.idEtapa = c.idEtapa
                                                  WHERE i.idLote = @idLote AND et.nombreEtapa = 'Producto terminado')
            THROW 50035, 'El lote aún no tiene inspección de producto terminado.', 1;

        BEGIN TRANSACTION;
            UPDATE Lote
            SET estadoLote = @decision, supervisorDecision = @supervisor, fechaDecision = SYSDATETIME()
            WHERE idLote = @idLote;
        COMMIT TRANSACTION;
        SELECT 'Decisión registrada' AS mensaje, @idLote AS idLote, @decision AS estado;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT ERROR_NUMBER() AS numeroError, ERROR_MESSAGE() AS mensajeError;
    END CATCH
END;
GO
DECLARE @lote INT = (SELECT TOP 1 idLote FROM Lote WHERE estadoLote = 'Pendiente' ORDER BY idLote);
DECLARE @supervisor INT = (SELECT TOP 1 e.idEmpleado FROM Empleado e JOIN Rol r ON r.idRol = e.idRol
                           WHERE r.nombreRol = 'Supervisor de calidad' ORDER BY e.idEmpleado);
EXEC dbo.usp_DecidirLote @idLote = @lote, @idEmpleado = @supervisor, @decision = 'Rechazado';
SELECT * FROM HistorialEstadoLote WHERE idLote = @lote ORDER BY fechaCambio;   -- evidencia del trigger C13
GO

-- C15. Tiempo promedio de decisión por producto (horas entre fabricación y decisión)
-- Propósito: medir cuánto tardan los supervisores en liberar o rechazar lotes.
SELECT p.nombreProducto,
       COUNT(*) AS lotesDecididos,
       SUM(CASE WHEN h.estadoNuevo = 'Rechazado' THEN 1 ELSE 0 END) AS rechazados,
       AVG(DATEDIFF(HOUR, CAST(l.fechaFabricacion AS DATETIME2(0)), h.fechaCambio)) AS horasPromedioDecision
FROM HistorialEstadoLote h
JOIN Lote l     ON l.idLote = h.idLote
JOIN Producto p ON p.idProducto = l.idProducto
WHERE h.estadoNuevo IN ('Aprobado', 'Rechazado')
GROUP BY p.nombreProducto
ORDER BY horasPromedioDecision DESC;
GO

/* =====================================================================
   LEON GUERRERO, LUCIANO ZABDIEL
   ===================================================================== */

-- C16. Trigger de control: consistencia de los resultados de una inspección
-- Propósito: garantizar las reglas que en el modelo sin bucles no se expresan con claves foráneas:
--   (1) todos los criterios de una inspección pertenecen a una sola etapa;
--   (2) un criterio cuantitativo registra valor medido y límites, y uno cualitativo un valor observado;
--   (3) cumpleCriterio coincide con la comparación entre el valor medido y los límites.
CREATE OR ALTER TRIGGER dbo.TR_ResultadoCriterio_Consistencia
ON dbo.ResultadoCriterio
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT r.idInspeccion
               FROM ResultadoCriterio r
               JOIN CriterioCalidad c ON c.idCriterioCalidad = r.idCriterioCalidad
               WHERE r.idInspeccion IN (SELECT idInspeccion FROM inserted)
               GROUP BY r.idInspeccion
               HAVING COUNT(DISTINCT c.idEtapa) > 1)
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50040, 'Una inspección solo puede evaluar criterios de una misma etapa.', 1;
    END;
    IF EXISTS (SELECT 1 FROM inserted r
               JOIN CriterioCalidad c ON c.idCriterioCalidad = r.idCriterioCalidad
               WHERE (c.tipoEvaluacion = 'Cuantitativo' AND (r.valorMedido IS NULL OR r.valorMinimoEsperado IS NULL OR r.valorMaximoEsperado IS NULL))
                  OR (c.tipoEvaluacion = 'Cualitativo' AND r.valorObservado IS NULL))
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50041, 'El resultado no tiene los datos que exige el tipo de criterio.', 1;
    END;
    IF EXISTS (SELECT 1 FROM inserted r
               WHERE r.valorMedido IS NOT NULL
                 AND r.cumpleCriterio <> CASE WHEN r.valorMedido BETWEEN r.valorMinimoEsperado AND r.valorMaximoEsperado
                                              THEN 1 ELSE 0 END)
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50042, 'El campo cumpleCriterio no coincide con el valor medido y los límites.', 1;
    END;
END;
GO
-- Prueba 1: registrar en la inspección 1 un criterio de otra etapa (debe fallar con 50040)
BEGIN TRY
    INSERT INTO ResultadoCriterio (idInspeccion, idCriterioCalidad, valorMinimoEsperado, valorMaximoEsperado, valorMedido, cumpleCriterio)
    VALUES (1, (SELECT TOP 1 c.idCriterioCalidad FROM CriterioCalidad c
                WHERE c.tipoEvaluacion = 'Cuantitativo'
                  AND c.idEtapa <> (SELECT TOP 1 c2.idEtapa FROM ResultadoCriterio r2
                                    JOIN CriterioCalidad c2 ON c2.idCriterioCalidad = r2.idCriterioCalidad
                                    WHERE r2.idInspeccion = 1)), 10, 20, 15, 1);
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS numeroError, ERROR_MESSAGE() AS mensajeError;
END CATCH;
GO
-- Prueba 2: marcar como "cumple" una medición fuera de los límites (debe fallar con 50042)
BEGIN TRY
    UPDATE ResultadoCriterio SET cumpleCriterio = 1
    WHERE idResultadoCriterio = (SELECT TOP 1 idResultadoCriterio FROM ResultadoCriterio
                                 WHERE valorMedido IS NOT NULL AND cumpleCriterio = 0 ORDER BY idResultadoCriterio);
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS numeroError, ERROR_MESSAGE() AS mensajeError;
END CATCH;
GO

-- C17. Función escalar: evalúa si un valor medido está dentro de la especificación
-- Propósito: calcular automáticamente el campo cumpleCriterio al registrar resultados (RF10).
CREATE OR ALTER FUNCTION dbo.fn_CumpleCriterio (@valor DECIMAL(10,2), @minimo DECIMAL(10,2), @maximo DECIMAL(10,2))
RETURNS BIT
AS
BEGIN
    IF @valor IS NULL OR (@minimo IS NULL AND @maximo IS NULL)
        RETURN NULL;
    IF (@minimo IS NULL OR @valor >= @minimo) AND (@maximo IS NULL OR @valor <= @maximo)
        RETURN 1;
    RETURN 0;
END;
GO

-- C18. Mediciones fuera de rango y su desviación respecto al límite (usa C17)
-- Propósito: cuantificar qué tan lejos de la especificación estuvieron las mediciones rechazadas.
SELECT l.codigoLote, p.nombreProducto, c.nombreCriterio, r.valorMinimoEsperado, r.valorMaximoEsperado, c.unidadMedida,
       r.valorMedido,
       CASE WHEN r.valorMedido < r.valorMinimoEsperado THEN r.valorMedido - r.valorMinimoEsperado
            ELSE r.valorMedido - r.valorMaximoEsperado END AS desviacion,
       dbo.fn_CumpleCriterio(r.valorMedido, r.valorMinimoEsperado, r.valorMaximoEsperado) AS cumpleSegunFuncion
FROM ResultadoCriterio r
JOIN CriterioCalidad c ON c.idCriterioCalidad = r.idCriterioCalidad
JOIN Inspeccion i      ON i.idInspeccion = r.idInspeccion
JOIN Lote l            ON l.idLote = i.idLote
JOIN Producto p        ON p.idProducto = l.idProducto
WHERE c.tipoEvaluacion = 'Cuantitativo'
  AND dbo.fn_CumpleCriterio(r.valorMedido, r.valorMinimoEsperado, r.valorMaximoEsperado) = 0
ORDER BY ABS(CASE WHEN r.valorMedido < r.valorMinimoEsperado THEN r.valorMedido - r.valorMinimoEsperado
                  ELSE r.valorMedido - r.valorMaximoEsperado END) DESC;
GO

/* =====================================================================
   BELLIDO TENORIO, DEYVIS ANDRE
   ===================================================================== */

-- C19. Análisis del plan de ejecución: inspecciones no conformes de un periodo
-- Propósito: medir el costo de la consulta más usada en los reportes y optimizarla con un índice.
SET STATISTICS IO ON;
SET STATISTICS TIME ON;
-- (En SSMS activar "Incluir plan de ejecución real" con Ctrl + M antes de ejecutar)
SELECT i.fechaInspeccion, i.idLote, i.idEmpleado, i.cantidadMuestra
FROM Inspeccion i
WHERE i.fechaInspeccion >= '2026-10-01' AND i.fechaInspeccion < '2026-11-01'
  AND i.resultadoInspeccion = 'No conforme';
GO
-- Mejora: índice no agrupado que cubre el filtro y las columnas devueltas
CREATE INDEX IX_Inspeccion_fecha_resultado
ON Inspeccion (resultadoInspeccion, fechaInspeccion)
INCLUDE (idLote, idEmpleado, cantidadMuestra);
GO
SELECT i.fechaInspeccion, i.idLote, i.idEmpleado, i.cantidadMuestra
FROM Inspeccion i
WHERE i.fechaInspeccion >= '2026-10-01' AND i.fechaInspeccion < '2026-11-01'
  AND i.resultadoInspeccion = 'No conforme';
SET STATISTICS IO OFF;
SET STATISTICS TIME OFF;
GO

-- C20. Acciones correctivas vencidas y días de retraso
-- Propósito: alertar al supervisor sobre acciones que superaron su fecha límite sin cerrarse (RF14).
SELECT td.nombreDefecto, l.codigoLote, a.descripcionAccion,
       a.responsableAccion AS responsable,
       a.fechaLimite, a.estadoAccion,
       DATEDIFF(DAY, a.fechaLimite, CAST(GETDATE() AS DATE)) AS diasRetraso
FROM AccionCorrectiva a
JOIN DefectoInspeccion d ON d.idDefectoInspeccion = a.idDefectoInspeccion
JOIN TipoDefecto td      ON td.idTipoDefecto = d.idTipoDefecto
JOIN Inspeccion i        ON i.idInspeccion = d.idInspeccion
JOIN Lote l              ON l.idLote = i.idLote
WHERE a.estadoAccion <> 'Cerrada'
  AND a.fechaLimite < CAST(GETDATE() AS DATE)
ORDER BY diasRetraso DESC;
GO

-- C21. Procedimiento: desempeño de responsables de acciones correctivas (HAVING y subconsulta)
-- Propósito: evaluar qué responsables cierran sus acciones a tiempo.
CREATE OR ALTER PROCEDURE dbo.usp_ReporteAccionesPorResponsable
    @idEmpresa   INT,
    @minAcciones INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM Empresa WHERE idEmpresa = @idEmpresa)
            THROW 50050, 'La empresa indicada no existe.', 1;

        -- La empresa de cada acción se obtiene por el único camino del modelo:
        -- AccionCorrectiva -> DefectoInspeccion -> Inspeccion -> Lote -> LineaProduccion -> Planta
        WITH AccionesEmpresa AS (
            SELECT a.responsableAccion, a.estadoAccion, a.fechaCierre, a.fechaLimite
            FROM AccionCorrectiva a
            JOIN DefectoInspeccion d ON d.idDefectoInspeccion = a.idDefectoInspeccion
            JOIN Inspeccion i        ON i.idInspeccion = d.idInspeccion
            JOIN Lote l              ON l.idLote = i.idLote
            JOIN LineaProduccion lp  ON lp.idLineaProduccion = l.idLineaProduccion
            JOIN Planta pl           ON pl.idPlanta = lp.idPlanta
            WHERE pl.idEmpresa = @idEmpresa)
        SELECT ae.responsableAccion AS responsable,
               COUNT(*) AS acciones,
               SUM(CASE WHEN ae.estadoAccion = 'Cerrada' AND ae.fechaCierre <= ae.fechaLimite THEN 1 ELSE 0 END) AS cerradasATiempo,
               CAST(100.0 * SUM(CASE WHEN ae.estadoAccion = 'Cerrada' AND ae.fechaCierre <= ae.fechaLimite THEN 1 ELSE 0 END)
                    / COUNT(*) AS DECIMAL(5,2)) AS porcentajeATiempo,
               (SELECT CAST(100.0 * SUM(CASE WHEN a2.estadoAccion = 'Cerrada' AND a2.fechaCierre <= a2.fechaLimite THEN 1 ELSE 0 END)
                            / COUNT(*) AS DECIMAL(5,2))
                FROM AccionesEmpresa a2) AS promedioEmpresa
        FROM AccionesEmpresa ae
        GROUP BY ae.responsableAccion
        HAVING COUNT(*) >= @minAcciones
        ORDER BY porcentajeATiempo DESC;
    END TRY
    BEGIN CATCH
        SELECT ERROR_NUMBER() AS numeroError, ERROR_MESSAGE() AS mensajeError;
    END CATCH
END;
GO
EXEC dbo.usp_ReporteAccionesPorResponsable @idEmpresa = 1, @minAcciones = 1;
EXEC dbo.usp_ReporteAccionesPorResponsable @idEmpresa = 99;   -- error controlado
GO

/* =====================================================================
   FLORES PORLLES, MARCO RODOLFO
   ===================================================================== */

-- C22. Procedimiento: clientes con reclamos y su tasa de reclamos por despacho (HAVING, subconsulta, errores)
-- Propósito: identificar a los clientes más afectados por problemas de calidad (RF16–RF18).
CREATE OR ALTER PROCEDURE dbo.usp_ReporteReclamosPorCliente
    @idEmpresa   INT,
    @minReclamos INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM Empresa WHERE idEmpresa = @idEmpresa)
            THROW 50060, 'La empresa indicada no existe.', 1;
        IF @minReclamos < 1
            THROW 50061, 'El mínimo de reclamos debe ser mayor que cero.', 1;

        SELECT c.nombreCliente,
               (SELECT COUNT(*) FROM Despacho d2 WHERE d2.idCliente = c.idCliente) AS despachos,
               COUNT(r.idReclamo) AS reclamos,
               SUM(CASE WHEN r.estadoReclamo <> 'Cerrado' THEN 1 ELSE 0 END) AS reclamosAbiertos,
               CAST(100.0 * COUNT(r.idReclamo) /
                    (SELECT COUNT(*) FROM Despacho d2 WHERE d2.idCliente = c.idCliente) AS DECIMAL(5,2)) AS tasaReclamos
        FROM Cliente c
        JOIN Despacho d         ON d.idCliente = c.idCliente
        JOIN Reclamo r          ON r.idDespacho = d.idDespacho
        JOIN Lote l             ON l.idLote = d.idLote                 -- la empresa se obtiene
        JOIN LineaProduccion lp ON lp.idLineaProduccion = l.idLineaProduccion   -- por el lote despachado
        JOIN Planta pl          ON pl.idPlanta = lp.idPlanta
        WHERE pl.idEmpresa = @idEmpresa
        GROUP BY c.idCliente, c.nombreCliente
        HAVING COUNT(r.idReclamo) >= @minReclamos
        ORDER BY tasaReclamos DESC;
    END TRY
    BEGIN CATCH
        SELECT ERROR_NUMBER() AS numeroError, ERROR_MESSAGE() AS mensajeError;
    END CATCH
END;
GO
EXEC dbo.usp_ReporteReclamosPorCliente @idEmpresa = 1;
GO

-- C23. Trazabilidad de reclamos: del reclamo al lote y a sus defectos de inspección
-- Propósito: vincular cada reclamo con la producción que lo originó (lo que pidió el cliente entrevistado).
SELECT r.idReclamo, r.fechaReclamo, r.motivoReclamo, r.estadoReclamo, c.nombreCliente,
       d.codigoDespacho, l.codigoLote, p.nombreProducto, l.fechaFabricacion,
       ISNULL((SELECT STRING_AGG(td.nombreDefecto, ', ')
               FROM Inspeccion i
               JOIN DefectoInspeccion di ON di.idInspeccion = i.idInspeccion
               JOIN TipoDefecto td ON td.idTipoDefecto = di.idTipoDefecto
               WHERE i.idLote = l.idLote), 'Sin defectos registrados') AS defectosEnInspeccion
FROM Reclamo r
JOIN Despacho d ON d.idDespacho = r.idDespacho
JOIN Cliente c  ON c.idCliente = d.idCliente
JOIN Lote l     ON l.idLote = d.idLote
JOIN Producto p ON p.idProducto = l.idProducto
ORDER BY r.fechaReclamo DESC;
GO

-- C24. Trigger de control: solo se despachan lotes aprobados y sin exceder sus unidades (RF17)
-- Propósito: impedir que un lote rechazado o pendiente llegue al cliente.
CREATE OR ALTER TRIGGER dbo.TR_Despacho_Validar
ON dbo.Despacho
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN Lote l ON l.idLote = i.idLote WHERE l.estadoLote <> 'Aprobado')
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50070, 'Solo se pueden despachar lotes aprobados.', 1;
    END;
    IF EXISTS (SELECT 1
               FROM (SELECT DISTINCT idLote FROM inserted) x
               JOIN Lote l ON l.idLote = x.idLote
               WHERE (SELECT SUM(d.cantidadDespachada) FROM Despacho d WHERE d.idLote = x.idLote) > l.cantidadUnidades)
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50071, 'La cantidad despachada supera las unidades del lote.', 1;
    END;
END;
GO
-- Prueba: despachar un lote rechazado (debe fallar)
BEGIN TRY
    INSERT INTO Despacho (idLote, idCliente, codigoDespacho, cantidadDespachada, fechaDespacho)
    VALUES ((SELECT TOP 1 idLote FROM Lote WHERE estadoLote = 'Rechazado'), 1, 'D-PRUEBA-001', 100, CAST(GETDATE() AS DATE));
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS numeroError, ERROR_MESSAGE() AS mensajeError;
END CATCH;
GO
