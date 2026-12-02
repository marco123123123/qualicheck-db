/* =====================================================================
   QualiCheck - Sistema de control de calidad de productos fabricados
   Startup: QualiSoft | Curso 1ASI0787 Base de datos | NRC 7923
   01_creacion.sql - Creación de la base de datos y de sus 19 tablas
   SGBD: Microsoft SQL Server 2022 (probado también en SQL Server 2025)
   Modelo sin bucles: 19 tablas y 18 relaciones (el diagrama forma un árbol)
   Convención de nombres:
     - Tablas: PascalCase, singular (Empresa, LineaProduccion)
     - Columnas: camelCase; PK = id<Tabla>; FK = mismo nombre que la PK referenciada
     - Restricciones: PK_<Tabla>, FK_<Tabla>_<TablaReferenciada>, UQ_<Tabla>_<columna>,
                      CK_<Tabla>_<columna>, DF_<Tabla>_<columna>, IX_<Tabla>_<columnas>
   ===================================================================== */

IF DB_ID('QualiCheckDB') IS NULL
    CREATE DATABASE QualiCheckDB;
GO
USE QualiCheckDB;
GO

/* ---------------------------------------------------------------------
   1. Estructura de la empresa
   --------------------------------------------------------------------- */
CREATE TABLE Empresa (
    idEmpresa         INT IDENTITY(1,1) NOT NULL,
    razonSocial       VARCHAR(150)      NOT NULL,
    rucEmpresa        CHAR(11)          NOT NULL,
    telefonoEmpresa   VARCHAR(15)       NULL,
    correoEmpresa     VARCHAR(100)      NULL,
    direccionEmpresa  VARCHAR(200)      NOT NULL,
    fechaRegistro     DATE              NOT NULL CONSTRAINT DF_Empresa_fechaRegistro DEFAULT (CAST(GETDATE() AS DATE)),
    CONSTRAINT PK_Empresa PRIMARY KEY (idEmpresa),
    CONSTRAINT UQ_Empresa_rucEmpresa UNIQUE (rucEmpresa),
    CONSTRAINT CK_Empresa_rucEmpresa CHECK (rucEmpresa NOT LIKE '%[^0-9]%' AND LEN(rucEmpresa) = 11)
);
GO

CREATE TABLE Planta (
    idPlanta          INT IDENTITY(1,1) NOT NULL,
    idEmpresa         INT               NOT NULL,
    nombrePlanta      VARCHAR(100)      NOT NULL,
    direccionPlanta   VARCHAR(200)      NOT NULL,
    estadoPlanta      VARCHAR(10)       NOT NULL CONSTRAINT DF_Planta_estadoPlanta DEFAULT ('Activa'),
    CONSTRAINT PK_Planta PRIMARY KEY (idPlanta),
    CONSTRAINT FK_Planta_Empresa FOREIGN KEY (idEmpresa) REFERENCES Empresa (idEmpresa),
    CONSTRAINT CK_Planta_estadoPlanta CHECK (estadoPlanta IN ('Activa', 'Inactiva'))
);
GO

CREATE TABLE LineaProduccion (
    idLineaProduccion INT IDENTITY(1,1) NOT NULL,
    idPlanta          INT               NOT NULL,
    nombreLinea       VARCHAR(100)      NOT NULL,
    estadoLinea       VARCHAR(10)       NOT NULL CONSTRAINT DF_LineaProduccion_estadoLinea DEFAULT ('Activa'),
    CONSTRAINT PK_LineaProduccion PRIMARY KEY (idLineaProduccion),
    CONSTRAINT FK_LineaProduccion_Planta FOREIGN KEY (idPlanta) REFERENCES Planta (idPlanta),
    CONSTRAINT CK_LineaProduccion_estadoLinea CHECK (estadoLinea IN ('Activa', 'Inactiva'))
);
GO

CREATE TABLE Rol (
    idRol             INT IDENTITY(1,1) NOT NULL,
    nombreRol         VARCHAR(50)       NOT NULL,
    descripcionRol    VARCHAR(200)      NULL,
    CONSTRAINT PK_Rol PRIMARY KEY (idRol),
    CONSTRAINT UQ_Rol_nombreRol UNIQUE (nombreRol)
);
GO

CREATE TABLE Empleado (
    idEmpleado        INT IDENTITY(1,1) NOT NULL,
    idRol             INT               NOT NULL,
    nombresEmpleado   VARCHAR(80)       NOT NULL,
    apellidosEmpleado VARCHAR(80)       NOT NULL,
    dniEmpleado       CHAR(8)           NOT NULL,
    correoEmpleado    VARCHAR(100)      NULL,
    telefonoEmpleado  VARCHAR(15)       NULL,
    CONSTRAINT PK_Empleado PRIMARY KEY (idEmpleado),
    CONSTRAINT FK_Empleado_Rol FOREIGN KEY (idRol) REFERENCES Rol (idRol),
    CONSTRAINT UQ_Empleado_dniEmpleado UNIQUE (dniEmpleado),
    CONSTRAINT CK_Empleado_dniEmpleado CHECK (dniEmpleado NOT LIKE '%[^0-9]%' AND LEN(dniEmpleado) = 8)
);
GO

/* ---------------------------------------------------------------------
   2. Productos y producción por lotes
   --------------------------------------------------------------------- */
CREATE TABLE Categoria (
    idCategoria          INT IDENTITY(1,1) NOT NULL,
    nombreCategoria      VARCHAR(80)       NOT NULL,
    descripcionCategoria VARCHAR(200)      NULL,
    CONSTRAINT PK_Categoria PRIMARY KEY (idCategoria),
    CONSTRAINT UQ_Categoria_nombreCategoria UNIQUE (nombreCategoria)
);
GO

CREATE TABLE Producto (
    idProducto          INT IDENTITY(1,1) NOT NULL,
    idCategoria         INT               NOT NULL,
    codigoProducto      VARCHAR(20)       NOT NULL,
    nombreProducto      VARCHAR(120)      NOT NULL,
    descripcionProducto VARCHAR(250)      NULL,
    CONSTRAINT PK_Producto PRIMARY KEY (idProducto),
    CONSTRAINT FK_Producto_Categoria FOREIGN KEY (idCategoria) REFERENCES Categoria (idCategoria),
    CONSTRAINT UQ_Producto_codigoProducto UNIQUE (codigoProducto)
);
GO

CREATE TABLE Lote (
    idLote              INT IDENTITY(1,1) NOT NULL,
    idProducto          INT               NOT NULL,
    idLineaProduccion   INT               NOT NULL,
    codigoLote          VARCHAR(20)       NOT NULL,
    cantidadUnidades    INT               NOT NULL,
    fechaFabricacion    DATE              NOT NULL,
    estadoLote          VARCHAR(10)       NOT NULL CONSTRAINT DF_Lote_estadoLote DEFAULT ('Pendiente'),
    supervisorDecision  VARCHAR(160)      NULL,
    fechaDecision       DATETIME2(0)      NULL,
    CONSTRAINT PK_Lote PRIMARY KEY (idLote),
    CONSTRAINT FK_Lote_Producto FOREIGN KEY (idProducto) REFERENCES Producto (idProducto),
    CONSTRAINT FK_Lote_LineaProduccion FOREIGN KEY (idLineaProduccion) REFERENCES LineaProduccion (idLineaProduccion),
    CONSTRAINT UQ_Lote_codigoLote UNIQUE (codigoLote),
    CONSTRAINT CK_Lote_cantidadUnidades CHECK (cantidadUnidades > 0),
    CONSTRAINT CK_Lote_estadoLote CHECK (estadoLote IN ('Pendiente', 'Aprobado', 'Rechazado')),
    -- Si el lote ya fue aprobado o rechazado, debe registrarse quién y cuándo decidió (RF13)
    CONSTRAINT CK_Lote_decision CHECK (
        (estadoLote = 'Pendiente' AND supervisorDecision IS NULL AND fechaDecision IS NULL)
        OR (estadoLote IN ('Aprobado', 'Rechazado') AND supervisorDecision IS NOT NULL AND fechaDecision IS NOT NULL)
    )
);
GO

/* ---------------------------------------------------------------------
   3. Inspecciones, criterios y defectos
   --------------------------------------------------------------------- */
CREATE TABLE Etapa (
    idEtapa          INT IDENTITY(1,1) NOT NULL,
    nombreEtapa      VARCHAR(60)       NOT NULL,
    numeroOrden      TINYINT           NOT NULL,
    descripcionEtapa VARCHAR(200)      NULL,
    CONSTRAINT PK_Etapa PRIMARY KEY (idEtapa),
    CONSTRAINT UQ_Etapa_nombreEtapa UNIQUE (nombreEtapa),
    CONSTRAINT UQ_Etapa_numeroOrden UNIQUE (numeroOrden),
    CONSTRAINT CK_Etapa_numeroOrden CHECK (numeroOrden > 0)
);
GO

-- Catálogo de criterios por etapa. Los límites propios de cada producto se registran
-- en ResultadoCriterio (especificación aplicada en cada medición).
CREATE TABLE CriterioCalidad (
    idCriterioCalidad   INT IDENTITY(1,1) NOT NULL,
    idEtapa             INT               NOT NULL,
    nombreCriterio      VARCHAR(100)      NOT NULL,
    tipoEvaluacion      VARCHAR(12)       NOT NULL,
    unidadMedida        VARCHAR(20)       NULL,
    condicionAceptacion VARCHAR(200)      NOT NULL,
    CONSTRAINT PK_CriterioCalidad PRIMARY KEY (idCriterioCalidad),
    CONSTRAINT FK_CriterioCalidad_Etapa FOREIGN KEY (idEtapa) REFERENCES Etapa (idEtapa),
    CONSTRAINT UQ_CriterioCalidad_nombre UNIQUE (idEtapa, nombreCriterio),
    CONSTRAINT CK_CriterioCalidad_tipoEvaluacion CHECK (tipoEvaluacion IN ('Cuantitativo', 'Cualitativo')),
    CONSTRAINT CK_CriterioCalidad_unidad CHECK (tipoEvaluacion = 'Cuantitativo' OR unidadMedida IS NULL)
);
GO

CREATE TABLE Inspeccion (
    idInspeccion          INT IDENTITY(1,1) NOT NULL,
    idLote                INT               NOT NULL,
    idEmpleado            INT               NOT NULL,
    fechaInspeccion       DATETIME2(0)      NOT NULL CONSTRAINT DF_Inspeccion_fechaInspeccion DEFAULT (SYSDATETIME()),
    cantidadMuestra       INT               NOT NULL,
    resultadoInspeccion   VARCHAR(12)       NOT NULL,
    observacionInspeccion VARCHAR(300)      NULL,
    CONSTRAINT PK_Inspeccion PRIMARY KEY (idInspeccion),
    CONSTRAINT FK_Inspeccion_Lote FOREIGN KEY (idLote) REFERENCES Lote (idLote),
    CONSTRAINT FK_Inspeccion_Empleado FOREIGN KEY (idEmpleado) REFERENCES Empleado (idEmpleado),
    CONSTRAINT CK_Inspeccion_cantidadMuestra CHECK (cantidadMuestra > 0),
    CONSTRAINT CK_Inspeccion_resultadoInspeccion CHECK (resultadoInspeccion IN ('Conforme', 'No conforme', 'Observado'))
);
GO

CREATE TABLE ResultadoCriterio (
    idResultadoCriterio INT IDENTITY(1,1) NOT NULL,
    idInspeccion        INT               NOT NULL,
    idCriterioCalidad   INT               NOT NULL,
    valorMinimoEsperado DECIMAL(10,2)     NULL,
    valorMaximoEsperado DECIMAL(10,2)     NULL,
    valorMedido         DECIMAL(10,2)     NULL,
    valorObservado      VARCHAR(100)      NULL,
    cumpleCriterio      BIT               NOT NULL,
    CONSTRAINT PK_ResultadoCriterio PRIMARY KEY (idResultadoCriterio),
    CONSTRAINT FK_ResultadoCriterio_Inspeccion FOREIGN KEY (idInspeccion) REFERENCES Inspeccion (idInspeccion),
    CONSTRAINT FK_ResultadoCriterio_CriterioCalidad FOREIGN KEY (idCriterioCalidad) REFERENCES CriterioCalidad (idCriterioCalidad),
    CONSTRAINT UQ_ResultadoCriterio UNIQUE (idInspeccion, idCriterioCalidad),
    CONSTRAINT CK_ResultadoCriterio_valor CHECK (valorMedido IS NOT NULL OR valorObservado IS NOT NULL),
    CONSTRAINT CK_ResultadoCriterio_rango CHECK (valorMinimoEsperado IS NULL OR valorMaximoEsperado IS NULL OR valorMinimoEsperado <= valorMaximoEsperado)
);
GO

CREATE TABLE TipoDefecto (
    idTipoDefecto      INT IDENTITY(1,1) NOT NULL,
    nombreDefecto      VARCHAR(80)       NOT NULL,
    descripcionDefecto VARCHAR(200)      NULL,
    severidadDefecto   VARCHAR(10)       NOT NULL,
    CONSTRAINT PK_TipoDefecto PRIMARY KEY (idTipoDefecto),
    CONSTRAINT UQ_TipoDefecto_nombreDefecto UNIQUE (nombreDefecto),
    CONSTRAINT CK_TipoDefecto_severidadDefecto CHECK (severidadDefecto IN ('Crítico', 'Grave', 'Leve'))
);
GO

CREATE TABLE DefectoInspeccion (
    idDefectoInspeccion INT IDENTITY(1,1) NOT NULL,
    idInspeccion        INT               NOT NULL,
    idTipoDefecto       INT               NOT NULL,
    cantidadAfectada    INT               NOT NULL,
    observacionDefecto  VARCHAR(300)      NULL,
    CONSTRAINT PK_DefectoInspeccion PRIMARY KEY (idDefectoInspeccion),
    CONSTRAINT FK_DefectoInspeccion_Inspeccion FOREIGN KEY (idInspeccion) REFERENCES Inspeccion (idInspeccion),
    CONSTRAINT FK_DefectoInspeccion_TipoDefecto FOREIGN KEY (idTipoDefecto) REFERENCES TipoDefecto (idTipoDefecto),
    CONSTRAINT UQ_DefectoInspeccion UNIQUE (idInspeccion, idTipoDefecto),
    CONSTRAINT CK_DefectoInspeccion_cantidadAfectada CHECK (cantidadAfectada > 0)
);
GO

CREATE TABLE AccionCorrectiva (
    idAccionCorrectiva  INT IDENTITY(1,1) NOT NULL,
    idDefectoInspeccion INT               NOT NULL,
    responsableAccion   VARCHAR(160)      NOT NULL,
    descripcionAccion   VARCHAR(300)      NOT NULL,
    fechaInicio         DATE              NOT NULL,
    fechaLimite         DATE              NOT NULL,
    fechaCierre         DATE              NULL,
    estadoAccion        VARCHAR(10)       NOT NULL CONSTRAINT DF_AccionCorrectiva_estadoAccion DEFAULT ('Pendiente'),
    CONSTRAINT PK_AccionCorrectiva PRIMARY KEY (idAccionCorrectiva),
    CONSTRAINT FK_AccionCorrectiva_DefectoInspeccion FOREIGN KEY (idDefectoInspeccion) REFERENCES DefectoInspeccion (idDefectoInspeccion),
    CONSTRAINT CK_AccionCorrectiva_estadoAccion CHECK (estadoAccion IN ('Pendiente', 'En proceso', 'Cerrada')),
    CONSTRAINT CK_AccionCorrectiva_fechas CHECK (fechaLimite >= fechaInicio AND (fechaCierre IS NULL OR fechaCierre >= fechaInicio))
);
GO

/* ---------------------------------------------------------------------
   4. Clientes, despachos y reclamos
   --------------------------------------------------------------------- */
CREATE TABLE Cliente (
    idCliente        INT IDENTITY(1,1) NOT NULL,
    tipoDocumento    VARCHAR(3)        NOT NULL,
    numeroDocumento  VARCHAR(12)       NOT NULL,
    nombreCliente    VARCHAR(150)      NOT NULL,
    telefonoCliente  VARCHAR(15)       NULL,
    correoCliente    VARCHAR(100)      NULL,
    direccionCliente VARCHAR(200)      NULL,
    CONSTRAINT PK_Cliente PRIMARY KEY (idCliente),
    CONSTRAINT UQ_Cliente_documento UNIQUE (tipoDocumento, numeroDocumento),
    CONSTRAINT CK_Cliente_tipoDocumento CHECK (tipoDocumento IN ('DNI', 'RUC', 'CE'))
);
GO

CREATE TABLE Despacho (
    idDespacho         INT IDENTITY(1,1) NOT NULL,
    idLote             INT               NOT NULL,
    idCliente          INT               NOT NULL,
    codigoDespacho     VARCHAR(20)       NOT NULL,
    cantidadDespachada INT               NOT NULL,
    fechaDespacho      DATE              NOT NULL,
    estadoDespacho     VARCHAR(10)       NOT NULL CONSTRAINT DF_Despacho_estadoDespacho DEFAULT ('Programado'),
    CONSTRAINT PK_Despacho PRIMARY KEY (idDespacho),
    CONSTRAINT FK_Despacho_Lote FOREIGN KEY (idLote) REFERENCES Lote (idLote),
    CONSTRAINT FK_Despacho_Cliente FOREIGN KEY (idCliente) REFERENCES Cliente (idCliente),
    CONSTRAINT UQ_Despacho_codigoDespacho UNIQUE (codigoDespacho),
    CONSTRAINT CK_Despacho_cantidadDespachada CHECK (cantidadDespachada > 0),
    CONSTRAINT CK_Despacho_estadoDespacho CHECK (estadoDespacho IN ('Programado', 'Enviado', 'Entregado'))
);
GO

CREATE TABLE Reclamo (
    idReclamo        INT IDENTITY(1,1) NOT NULL,
    idDespacho       INT               NOT NULL,
    fechaReclamo     DATE              NOT NULL,
    motivoReclamo    VARCHAR(100)      NOT NULL,
    detalleReclamo   VARCHAR(500)      NULL,
    estadoReclamo    VARCHAR(12)       NOT NULL CONSTRAINT DF_Reclamo_estadoReclamo DEFAULT ('Abierto'),
    respuestaReclamo VARCHAR(500)      NULL,
    CONSTRAINT PK_Reclamo PRIMARY KEY (idReclamo),
    CONSTRAINT FK_Reclamo_Despacho FOREIGN KEY (idDespacho) REFERENCES Despacho (idDespacho),
    CONSTRAINT CK_Reclamo_estadoReclamo CHECK (estadoReclamo IN ('Abierto', 'En atención', 'Cerrado'))
);
GO

/* ---------------------------------------------------------------------
   5. Auditoría: historial de cambios de estado de los lotes
      (la llena el trigger histórico TR_Lote_HistorialEstado, script 03)
   --------------------------------------------------------------------- */
CREATE TABLE HistorialEstadoLote (
    idHistorialEstadoLote INT IDENTITY(1,1) NOT NULL,
    idLote                INT               NOT NULL,
    estadoAnterior        VARCHAR(10)       NULL,
    estadoNuevo           VARCHAR(10)       NOT NULL,
    responsableCambio     VARCHAR(160)      NULL,
    fechaCambio           DATETIME2(0)      NOT NULL CONSTRAINT DF_HistorialEstadoLote_fechaCambio DEFAULT (SYSDATETIME()),
    usuarioBD             VARCHAR(128)      NOT NULL CONSTRAINT DF_HistorialEstadoLote_usuarioBD DEFAULT (SUSER_SNAME()),
    CONSTRAINT PK_HistorialEstadoLote PRIMARY KEY (idHistorialEstadoLote),
    CONSTRAINT FK_HistorialEstadoLote_Lote FOREIGN KEY (idLote) REFERENCES Lote (idLote),
    CONSTRAINT CK_HistorialEstadoLote_estadoNuevo CHECK (estadoNuevo IN ('Pendiente', 'Aprobado', 'Rechazado'))
);
GO

/* ---------------------------------------------------------------------
   6. Índices de apoyo para las consultas frecuentes
   --------------------------------------------------------------------- */
CREATE INDEX IX_Lote_idProducto        ON Lote (idProducto);
CREATE INDEX IX_Lote_idLineaProduccion ON Lote (idLineaProduccion);
CREATE INDEX IX_Inspeccion_idLote      ON Inspeccion (idLote);
CREATE INDEX IX_ResultadoCriterio_idCriterioCalidad ON ResultadoCriterio (idCriterioCalidad);
CREATE INDEX IX_DefectoInspeccion_idTipoDefecto ON DefectoInspeccion (idTipoDefecto);
CREATE INDEX IX_Despacho_idCliente     ON Despacho (idCliente);
GO
