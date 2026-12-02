/* =====================================================================
   QualiCheck - 04_mongo_creacion_carga.js  (ejecutar en mongosh)
   Crea la base qualicheck_nosql, sus 3 colecciones con validación de esquema
   ($jsonSchema), índices, y carga los documentos de prueba.
   Los datos son coherentes con la base relacional (02_carga.sql).
   ===================================================================== */
use('qualicheck_nosql');

['historialLotes', 'fichasProducto', 'reclamosCliente'].forEach(c => { if (db.getCollectionNames().includes(c)) db.getCollection(c).drop(); });

// ---------- Colección historialLotes ----------
db.createCollection('historialLotes', {
  validator: {
    "$jsonSchema": {
      bsonType: "object",
      title: "Historial de calidad de un lote",
      required: ["_id", "idLote", "empresa", "producto", "linea", "fechaFabricacion", "cantidadUnidades", "estado", "inspecciones", "resumen"],
      properties: {
        _id: {
          bsonType: "string",
          pattern: "^L-[A-Z]{3}[0-9]{2}-[0-9]{4}-[0-9]{2}$",
          description: "Código de trazabilidad del lote"
        },
        idLote: { bsonType: "int", minimum: 1 },
        empresa: {
          bsonType: "object",
          required: ["ruc", "razonSocial"],
          properties: { ruc: { bsonType: "string", pattern: "^[0-9]{11}$" }, razonSocial: { bsonType: "string" } }
        },
        producto: {
          bsonType: "object",
          required: ["codigo", "nombre", "categoria"],
          properties: { codigo: { bsonType: "string" }, nombre: { bsonType: "string" }, categoria: { bsonType: "string" } }
        },
        linea: {
          bsonType: "object",
          required: ["nombre", "planta"],
          properties: { nombre: { bsonType: "string" }, planta: { bsonType: "string" } }
        },
        fechaFabricacion: { bsonType: "date" },
        cantidadUnidades: { bsonType: "int", minimum: 1 },
        estado: { enum: ["Pendiente", "Aprobado", "Rechazado"] },
        decision: {
          bsonType: "object",
          required: ["supervisor", "fecha"],
          properties: { supervisor: { bsonType: "string" }, fecha: { bsonType: "date" } }
        },
        inspecciones: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["etapa", "fecha", "inspector", "cantidadMuestra", "resultado", "resultados"],
            properties: {
              etapa: { enum: ["Materia prima", "En proceso", "Producto terminado"] },
              orden: { bsonType: "int", minimum: 1, maximum: 3 },
              fecha: { bsonType: "date" },
              inspector: { bsonType: "string" },
              cantidadMuestra: { bsonType: "int", minimum: 1 },
              resultado: { enum: ["Conforme", "No conforme", "Observado"] },
              observacion: { bsonType: "string" },
              resultados: {
                bsonType: "array",
                minItems: 1,
                items: {
                  bsonType: "object",
                  required: ["criterio", "tipoEvaluacion", "cumple"],
                  properties: {
                    criterio: { bsonType: "string" },
                    tipoEvaluacion: { enum: ["Cuantitativo", "Cualitativo"] },
                    valorMedido: { bsonType: ["double", "int", "decimal"] },
                    unidadMedida: { bsonType: "string" },
                    valorObservado: { bsonType: "string" },
                    cumple: { bsonType: "bool" }
                  }
                }
              },
              defectos: {
                bsonType: "array",
                items: {
                  bsonType: "object",
                  required: ["tipo", "severidad", "cantidadAfectada"],
                  properties: {
                    tipo: { bsonType: "string" },
                    severidad: { enum: ["Crítico", "Grave", "Leve"] },
                    cantidadAfectada: { bsonType: "int", minimum: 1 },
                    observacion: { bsonType: "string" },
                    accionCorrectiva: {
                      bsonType: "object",
                      required: ["descripcion", "responsable", "fechaInicio", "fechaLimite", "estado"],
                      properties: {
                        descripcion: { bsonType: "string", minLength: 5 },
                        responsable: { bsonType: "string" },
                        fechaInicio: { bsonType: "date" },
                        fechaLimite: { bsonType: "date" },
                        fechaCierre: { bsonType: "date" },
                        estado: { enum: ["Pendiente", "En proceso", "Cerrada"] }
                      }
                    }
                  }
                }
              }
            }
          }
        },
        resumen: {
          bsonType: "object",
          required: ["inspecciones", "unidadesInspeccionadas", "unidadesDefectuosas", "tasaDefectos"],
          properties: {
            inspecciones: { bsonType: "int", minimum: 0 },
            unidadesInspeccionadas: { bsonType: "int", minimum: 0 },
            unidadesDefectuosas: { bsonType: "int", minimum: 0 },
            tasaDefectos: { bsonType: ["double", "int"], minimum: 0, maximum: 100 }
          }
        }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
});

// ---------- Colección fichasProducto ----------
db.createCollection('fichasProducto', {
  validator: {
    "$jsonSchema": {
      bsonType: "object",
      title: "Ficha técnica de un producto",
      required: ["_id", "nombre", "categoria", "empresa", "especificaciones", "criterios", "totalReclamos", "ultimosReclamos"],
      properties: {
        _id: { bsonType: "string", pattern: "^[A-Z]{3}-[A-Z0-9-]+$", description: "Código (SKU) del producto" },
        nombre: { bsonType: "string", minLength: 3 },
        descripcion: { bsonType: "string" },
        categoria: { enum: ["Envases", "Botellas", "Tapas", "Prendas", "Conservas", "Bebidas"] },
        empresa: {
          bsonType: "object",
          required: ["ruc", "razonSocial"],
          properties: { ruc: { bsonType: "string", pattern: "^[0-9]{11}$" }, razonSocial: { bsonType: "string" } }
        },
        especificaciones: {
          bsonType: "object",
          minProperties: 1,
          description: "Atributos propios de cada categoría (estructura flexible)"
        },
        criterios: {
          bsonType: "array",
          minItems: 1,
          items: {
            bsonType: "object",
            required: ["etapa", "nombre", "tipoEvaluacion", "condicion"],
            properties: {
              etapa: { enum: ["Materia prima", "En proceso", "Producto terminado"] },
              nombre: { bsonType: "string" },
              tipoEvaluacion: { enum: ["Cuantitativo", "Cualitativo"] },
              minimo: { bsonType: ["double", "int"] },
              maximo: { bsonType: ["double", "int"] },
              unidad: { bsonType: "string" },
              condicion: { bsonType: "string" }
            }
          }
        },
        totalReclamos: { bsonType: "int", minimum: 0 },
        ultimosReclamos: {
          bsonType: "array",
          maxItems: 3,
          description: "Subconjunto con los 3 reclamos más recientes",
          items: {
            bsonType: "object",
            required: ["reclamoId", "fecha", "motivo", "estado"],
            properties: {
              reclamoId: { bsonType: "string", pattern: "^R-[0-9]{4}$" },
              fecha: { bsonType: "date" },
              motivo: { bsonType: "string" },
              estado: { enum: ["Abierto", "En atención", "Cerrado"] }
            }
          }
        },
        version: { bsonType: "int", minimum: 1 },
        actualizado: { bsonType: "date" }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
});

// ---------- Colección reclamosCliente ----------
db.createCollection('reclamosCliente', {
  validator: {
    "$jsonSchema": {
      bsonType: "object",
      title: "Reclamo de un cliente con su seguimiento",
      required: ["_id", "fechaReclamo", "motivo", "estado", "cliente", "despacho", "lote", "seguimiento"],
      properties: {
        _id: { bsonType: "string", pattern: "^R-[0-9]{4}$" },
        fechaReclamo: { bsonType: "date" },
        motivo: { bsonType: "string", minLength: 3 },
        detalle: { bsonType: "string", maxLength: 500 },
        estado: { enum: ["Abierto", "En atención", "Cerrado"] },
        empresaRuc: { bsonType: "string", pattern: "^[0-9]{11}$" },
        cliente: {
          bsonType: "object",
          required: ["tipoDocumento", "numeroDocumento", "nombre"],
          properties: {
            tipoDocumento: { enum: ["DNI", "RUC", "CE"] },
            numeroDocumento: { bsonType: "string", pattern: "^[0-9]{8,12}$" },
            nombre: { bsonType: "string" }
          }
        },
        despacho: {
          bsonType: "object",
          required: ["codigo", "fecha", "cantidad"],
          properties: { codigo: { bsonType: "string" }, fecha: { bsonType: "date" }, cantidad: { bsonType: "int", minimum: 1 } }
        },
        lote: {
          bsonType: "object",
          required: ["codigo", "productoCodigo", "producto"],
          properties: {
            codigo: { bsonType: "string", pattern: "^L-" },
            productoCodigo: { bsonType: "string" },
            producto: { bsonType: "string" }
          }
        },
        seguimiento: {
          bsonType: "array",
          minItems: 1,
          items: {
            bsonType: "object",
            required: ["fecha", "estado", "comentario", "usuario"],
            properties: {
              fecha: { bsonType: "date" },
              estado: { enum: ["Abierto", "En atención", "Cerrado"] },
              comentario: { bsonType: "string" },
              usuario: { bsonType: "string" }
            }
          }
        },
        evidencias: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["tipo", "url"],
            properties: { tipo: { enum: ["foto", "video", "documento"] }, url: { bsonType: "string", pattern: "^https://" } }
          }
        },
        respuesta: { bsonType: "string" }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
});

// ---------- Índices ----------
db.historialLotes.createIndex({ 'producto.codigo': 1, fechaFabricacion: -1 });
db.historialLotes.createIndex({ estado: 1 });
db.historialLotes.createIndex({ 'inspecciones.defectos.tipo': 1 });
db.fichasProducto.createIndex({ categoria: 1 });
db.reclamosCliente.createIndex({ 'cliente.numeroDocumento': 1, fechaReclamo: -1 });
db.reclamosCliente.createIndex({ 'lote.codigo': 1 });

// ---------- Carga de historialLotes: 52 documentos ----------
db.historialLotes.insertMany([
  {
    _id: "L-ENV01-2608-01",
    idLote: NumberInt(1),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-500", nombre: "Envase PP 500 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-08-03T00:00:00Z"),
    cantidadUnidades: NumberInt(4800),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-08-03T16:00:00Z"),
        inspector: "Miguel Huerta Ramos",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Índice de fluidez de la resina",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 10.95,
            unidadMedida: "g/10 min"
          }
        ],
        defectos: []
      },
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-08-04T03:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.97,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-04T07:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso del envase",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 19.14,
            unidadMedida: "g"
          },
          {
            criterio: "Ajuste de tapa",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(3),
      unidadesInspeccionadas: NumberInt(282),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Carlos Mendoza Ríos", fecha: ISODate("2026-08-05T12:00:00Z") }
  },
  {
    _id: "L-BOT03-2608-01",
    idLote: NumberInt(2),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "BOT-625", nombre: "Botella PET 625 ml", categoria: "Botellas" },
    linea: { nombre: "Soplado de botellas", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-08-05T00:00:00Z"),
    cantidadUnidades: NumberInt(5900),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-08-06T01:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Humedad de la resina PET",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.01,
            unidadMedida: "%"
          }
        ],
        defectos: []
      },
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-08-06T05:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.3,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-06T20:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(125),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Transparencia",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          },
          {
            criterio: "Volumen de llenado",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 616.41,
            unidadMedida: "ml"
          }
        ],
        defectos: [
          {
            tipo: "Peso fuera de rango",
            severidad: "Grave",
            cantidadAfectada: NumberInt(29),
            observacion: "Detectado al evaluar «Volumen de llenado»",
            accionCorrectiva: {
              descripcion: "Recalibrar la dosificadora y la balanza",
              responsable: "Carlos Mendoza Ríos",
              fechaInicio: ISODate("2026-08-07T00:00:00Z"),
              fechaLimite: ISODate("2026-08-21T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-08-21T00:00:00Z")
            }
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(3),
      unidadesInspeccionadas: NumberInt(300),
      unidadesDefectuosas: NumberInt(29),
      tasaDefectos: 9.67
    },
    decision: { supervisor: "Carlos Mendoza Ríos", fecha: ISODate("2026-08-07T00:00:00Z") }
  },
  {
    _id: "L-TAP05-2608-01",
    idLote: NumberInt(3),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "TAP-28", nombre: "Tapa rosca 28 mm", categoria: "Tapas" },
    linea: { nombre: "Inyección de tapas", planta: "Planta Lurín" },
    fechaFabricacion: ISODate("2026-08-08T00:00:00Z"),
    cantidadUnidades: NumberInt(2600),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-08-08T19:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(32),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Diámetro interno",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 27.69,
            unidadMedida: "mm"
          }
        ],
        defectos: [
          {
            tipo: "Medida fuera de tolerancia",
            severidad: "Grave",
            cantidadAfectada: NumberInt(4),
            observacion: "Detectado al evaluar «Diámetro interno»",
            accionCorrectiva: {
              descripcion: "Recalibrar plantillas y equipos de medición",
              responsable: "Patricia Salazar Cueva",
              fechaInicio: ISODate("2026-08-09T00:00:00Z"),
              fechaLimite: ISODate("2026-08-23T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-08-23T00:00:00Z")
            }
          }
        ]
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-09T08:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Torque de apertura",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 14.45,
            unidadMedida: "lbf·in"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(64),
      unidadesDefectuosas: NumberInt(4),
      tasaDefectos: 6.25
    },
    decision: { supervisor: "Carlos Mendoza Ríos", fecha: ISODate("2026-08-09T21:00:00Z") }
  },
  {
    _id: "L-POL06-2608-01",
    idLote: NumberInt(4),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "POL-ALG-M", nombre: "Polo algodón talla M", categoria: "Prendas" },
    linea: { nombre: "Confección de polos", planta: "Taller Gamarra" },
    fechaFabricacion: ISODate("2026-08-10T00:00:00Z"),
    cantidadUnidades: NumberInt(1400),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-08-11T01:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Gramaje de tela",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 175.03,
            unidadMedida: "g/m2"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-11T06:00:00Z"),
        inspector: "Pedro Gómez Rojas",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Largo de prenda",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 71.56,
            unidadMedida: "cm"
          },
          { criterio: "Costuras", tipoEvaluacion: "Cualitativo", cumple: true, valorObservado: "Cumple la condición" }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(157),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Ana Torres Vega", fecha: ISODate("2026-08-11T17:00:00Z") }
  },
  {
    _id: "L-CON09-2608-01",
    idLote: NumberInt(5),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "CON-DUR-820", nombre: "Durazno en almíbar 820 g", categoria: "Conservas" },
    linea: { nombre: "Envasado de conservas", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-08-11T00:00:00Z"),
    cantidadUnidades: NumberInt(1700),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-08-12T04:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Grados Brix de la fruta",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 11.44,
            unidadMedida: "°Bx"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-12T21:00:00Z"),
        inspector: "Diana Mejía Lazo",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso neto",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 822.61,
            unidadMedida: "g"
          },
          {
            criterio: "Sellado de lata",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(130),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Héctor Navarro Pino", fecha: ISODate("2026-08-13T19:00:00Z") }
  },
  {
    _id: "L-JUG10-2608-01",
    idLote: NumberInt(6),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "JUG-NAR-1L", nombre: "Néctar de naranja 1 L", categoria: "Bebidas" },
    linea: { nombre: "Envasado de jugos", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-08-15T00:00:00Z"),
    cantidadUnidades: NumberInt(2600),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-08-15T16:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(80),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "pH del néctar",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 4.03,
            unidadMedida: "pH"
          }
        ],
        defectos: [
          {
            tipo: "Contaminación",
            severidad: "Crítico",
            cantidadAfectada: NumberInt(15),
            observacion: "Detectado al evaluar «pH del néctar»",
            accionCorrectiva: {
              descripcion: "Reforzar la limpieza y la inspección de insumos",
              responsable: "Héctor Navarro Pino",
              fechaInicio: ISODate("2026-08-16T00:00:00Z"),
              fechaLimite: ISODate("2026-08-21T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-08-19T00:00:00Z")
            }
          }
        ]
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-16T11:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(32),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Volumen de llenado",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 993.84,
            unidadMedida: "ml"
          }
        ],
        defectos: [
          {
            tipo: "Peso fuera de rango",
            severidad: "Grave",
            cantidadAfectada: NumberInt(6),
            observacion: "Detectado al evaluar «Volumen de llenado»",
            accionCorrectiva: {
              descripcion: "Recalibrar la dosificadora y la balanza",
              responsable: "Héctor Navarro Pino",
              fechaInicio: ISODate("2026-08-17T00:00:00Z"),
              fechaLimite: ISODate("2026-08-31T00:00:00Z"),
              estado: "En proceso"
            }
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(112),
      unidadesDefectuosas: NumberInt(21),
      tasaDefectos: 18.75
    },
    decision: { supervisor: "Héctor Navarro Pino", fecha: ISODate("2026-08-16T16:00:00Z") }
  },
  {
    _id: "L-ENV02-2608-01",
    idLote: NumberInt(7),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-1000", nombre: "Envase PP 1000 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-08-16T00:00:00Z"),
    cantidadUnidades: NumberInt(5400),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-08-16T20:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.98,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-17T07:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso del envase",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 34.66,
            unidadMedida: "g"
          },
          {
            criterio: "Apariencia",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(130),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-08-18T01:00:00Z") }
  },
  {
    _id: "L-BOT04-2608-01",
    idLote: NumberInt(8),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "BOT-2500", nombre: "Botella PET 2.5 L", categoria: "Botellas" },
    linea: { nombre: "Soplado de botellas", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-08-18T00:00:00Z"),
    cantidadUnidades: NumberInt(6200),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-08-18T14:00:00Z"),
        inspector: "Miguel Huerta Ramos",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.34,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-18T22:00:00Z"),
        inspector: "Miguel Huerta Ramos",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Resistencia a presión",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 10.66,
            unidadMedida: "bar"
          },
          {
            criterio: "Transparencia",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(205),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-08-19T17:00:00Z") }
  },
  {
    _id: "L-POL07-2608-01",
    idLote: NumberInt(9),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "POL-ALG-L", nombre: "Polo algodón talla L", categoria: "Prendas" },
    linea: { nombre: "Confección de polos", planta: "Taller Gamarra" },
    fechaFabricacion: ISODate("2026-08-21T00:00:00Z"),
    cantidadUnidades: NumberInt(1400),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-08-21T22:00:00Z"),
        inspector: "Elena Vargas Díaz",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Gramaje de tela",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 175.52,
            unidadMedida: "g/m2"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-22T01:00:00Z"),
        inspector: "Elena Vargas Díaz",
        cantidadMuestra: NumberInt(32),
        resultado: "Observado",
        observacion: "Defecto menor; se recomienda seguimiento",
        resultados: [
          {
            criterio: "Largo de prenda",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 74.72,
            unidadMedida: "cm"
          },
          { criterio: "Costuras", tipoEvaluacion: "Cualitativo", cumple: true, valorObservado: "Cumple la condición" }
        ],
        defectos: [
          {
            tipo: "Mancha",
            severidad: "Leve",
            cantidadAfectada: NumberInt(3),
            observacion: "Defecto menor dentro de la tolerancia"
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(64),
      unidadesDefectuosas: NumberInt(3),
      tasaDefectos: 4.69
    },
    decision: { supervisor: "Ana Torres Vega", fecha: ISODate("2026-08-22T18:00:00Z") }
  },
  {
    _id: "L-CAM08-2608-01",
    idLote: NumberInt(10),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "CAM-OXF-M", nombre: "Camisa oxford talla M", categoria: "Prendas" },
    linea: { nombre: "Confección de camisas", planta: "Planta Ate" },
    fechaFabricacion: ISODate("2026-08-22T00:00:00Z"),
    cantidadUnidades: NumberInt(1400),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-08-22T23:00:00Z"),
        inspector: "Elena Vargas Díaz",
        cantidadMuestra: NumberInt(50),
        resultado: "Observado",
        observacion: "Defecto menor; se recomienda seguimiento",
        resultados: [
          {
            criterio: "Tono de color",
            tipoEvaluacion: "Cualitativo",
            cumple: false,
            valorObservado: "Defectos visibles en la muestra"
          }
        ],
        defectos: [
          {
            tipo: "Mancha",
            severidad: "Leve",
            cantidadAfectada: NumberInt(12),
            observacion: "Detectado al evaluar «Tono de color»"
          }
        ]
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-23T01:00:00Z"),
        inspector: "Pedro Gómez Rojas",
        cantidadMuestra: NumberInt(125),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Largo de manga",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 63.71,
            unidadMedida: "cm"
          }
        ],
        defectos: [
          {
            tipo: "Medida fuera de tolerancia",
            severidad: "Grave",
            cantidadAfectada: NumberInt(20),
            observacion: "Detectado al evaluar «Largo de manga»",
            accionCorrectiva: {
              descripcion: "Recalibrar plantillas y equipos de medición",
              responsable: "Ana Torres Vega",
              fechaInicio: ISODate("2026-08-24T00:00:00Z"),
              fechaLimite: ISODate("2026-08-29T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-08-26T00:00:00Z")
            }
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(175),
      unidadesDefectuosas: NumberInt(32),
      tasaDefectos: 18.29
    },
    decision: { supervisor: "Ana Torres Vega", fecha: ISODate("2026-08-23T13:00:00Z") }
  },
  {
    _id: "L-MER11-2608-01",
    idLote: NumberInt(11),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "MER-FRE-300", nombre: "Mermelada de fresa 300 g", categoria: "Conservas" },
    linea: { nombre: "Elaboración de mermeladas", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-08-26T00:00:00Z"),
    cantidadUnidades: NumberInt(1600),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-08-26T23:00:00Z"),
        inspector: "Julia Campos Ortiz",
        cantidadMuestra: NumberInt(125),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Grados Brix",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 70.38,
            unidadMedida: "°Bx"
          }
        ],
        defectos: [
          {
            tipo: "Peso fuera de rango",
            severidad: "Grave",
            cantidadAfectada: NumberInt(25),
            observacion: "Detectado al evaluar «Grados Brix»",
            accionCorrectiva: {
              descripcion: "Recalibrar la dosificadora y la balanza",
              responsable: "Carmen Rivas León",
              fechaInicio: ISODate("2026-08-27T00:00:00Z"),
              fechaLimite: ISODate("2026-09-10T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-08-31T00:00:00Z")
            }
          }
        ]
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-27T11:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso neto",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 303.71,
            unidadMedida: "g"
          },
          {
            criterio: "Sellado de tapa",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(250),
      unidadesDefectuosas: NumberInt(25),
      tasaDefectos: 10.0
    },
    decision: { supervisor: "Carmen Rivas León", fecha: ISODate("2026-08-28T07:00:00Z") }
  },
  {
    _id: "L-ENV01-2608-02",
    idLote: NumberInt(12),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-500", nombre: "Envase PP 500 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-08-28T00:00:00Z"),
    cantidadUnidades: NumberInt(5600),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-08-28T15:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Índice de fluidez de la resina",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 11.23,
            unidadMedida: "g/10 min"
          }
        ],
        defectos: []
      },
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-08-28T18:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.98,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-28T20:00:00Z"),
        inspector: "Miguel Huerta Ramos",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso del envase",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 18.86,
            unidadMedida: "g"
          },
          {
            criterio: "Ajuste de tapa",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(3),
      unidadesInspeccionadas: NumberInt(237),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Carlos Mendoza Ríos", fecha: ISODate("2026-08-29T17:00:00Z") }
  },
  {
    _id: "L-BOT03-2608-02",
    idLote: NumberInt(13),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "BOT-625", nombre: "Botella PET 625 ml", categoria: "Botellas" },
    linea: { nombre: "Soplado de botellas", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-08-29T00:00:00Z"),
    cantidadUnidades: NumberInt(6100),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-08-29T12:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Humedad de la resina PET",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.01,
            unidadMedida: "%"
          }
        ],
        defectos: []
      },
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-08-29T17:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.29,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-08-30T07:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(50),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Transparencia",
            tipoEvaluacion: "Cualitativo",
            cumple: false,
            valorObservado: "Defectos visibles en la muestra"
          },
          {
            criterio: "Volumen de llenado",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 622.24,
            unidadMedida: "ml"
          }
        ],
        defectos: [
          {
            tipo: "Burbujas",
            severidad: "Grave",
            cantidadAfectada: NumberInt(5),
            observacion: "Detectado al evaluar «Transparencia»",
            accionCorrectiva: {
              descripcion: "Revisar el secado de la resina antes del uso",
              responsable: "Patricia Salazar Cueva",
              fechaInicio: ISODate("2026-08-31T00:00:00Z"),
              fechaLimite: ISODate("2026-09-05T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-09-03T00:00:00Z")
            }
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(3),
      unidadesInspeccionadas: NumberInt(207),
      unidadesDefectuosas: NumberInt(5),
      tasaDefectos: 2.42
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-08-31T01:00:00Z") }
  },
  {
    _id: "L-TAP05-2609-01",
    idLote: NumberInt(14),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "TAP-28", nombre: "Tapa rosca 28 mm", categoria: "Tapas" },
    linea: { nombre: "Inyección de tapas", planta: "Planta Lurín" },
    fechaFabricacion: ISODate("2026-09-01T00:00:00Z"),
    cantidadUnidades: NumberInt(3600),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-09-02T02:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Diámetro interno",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 27.98,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-02T17:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Torque de apertura",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 15.52,
            unidadMedida: "lbf·in"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(205),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Carlos Mendoza Ríos", fecha: ISODate("2026-09-03T13:00:00Z") }
  },
  {
    _id: "L-POL06-2609-01",
    idLote: NumberInt(15),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "POL-ALG-M", nombre: "Polo algodón talla M", categoria: "Prendas" },
    linea: { nombre: "Confección de polos", planta: "Taller Gamarra" },
    fechaFabricacion: ISODate("2026-09-02T00:00:00Z"),
    cantidadUnidades: NumberInt(1600),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-09-03T00:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Gramaje de tela",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 168.02,
            unidadMedida: "g/m2"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-03T03:00:00Z"),
        inspector: "Pedro Gómez Rojas",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Largo de prenda",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 71.57,
            unidadMedida: "cm"
          },
          { criterio: "Costuras", tipoEvaluacion: "Cualitativo", cumple: true, valorObservado: "Cumple la condición" }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(205),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Ana Torres Vega", fecha: ISODate("2026-09-03T20:00:00Z") }
  },
  {
    _id: "L-CON09-2609-01",
    idLote: NumberInt(16),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "CON-DUR-820", nombre: "Durazno en almíbar 820 g", categoria: "Conservas" },
    linea: { nombre: "Envasado de conservas", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-09-05T00:00:00Z"),
    cantidadUnidades: NumberInt(1300),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-09-06T02:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(32),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Grados Brix de la fruta",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 8.58,
            unidadMedida: "°Bx"
          }
        ],
        defectos: [
          {
            tipo: "Peso fuera de rango",
            severidad: "Grave",
            cantidadAfectada: NumberInt(5),
            observacion: "Detectado al evaluar «Grados Brix de la fruta»",
            accionCorrectiva: {
              descripcion: "Recalibrar la dosificadora y la balanza",
              responsable: "Héctor Navarro Pino",
              fechaInicio: ISODate("2026-09-07T00:00:00Z"),
              fechaLimite: ISODate("2026-09-14T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-09-14T00:00:00Z")
            }
          }
        ]
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-06T05:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(50),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Peso neto",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 822.71,
            unidadMedida: "g"
          },
          {
            criterio: "Sellado de lata",
            tipoEvaluacion: "Cualitativo",
            cumple: false,
            valorObservado: "Defectos visibles en la muestra"
          }
        ],
        defectos: [
          {
            tipo: "Sellado defectuoso",
            severidad: "Crítico",
            cantidadAfectada: NumberInt(13),
            observacion: "Detectado al evaluar «Sellado de lata»",
            accionCorrectiva: {
              descripcion: "Revisar la selladora y cambiar empaquetaduras",
              responsable: "Carmen Rivas León",
              fechaInicio: ISODate("2026-09-07T00:00:00Z"),
              fechaLimite: ISODate("2026-09-21T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-09-12T00:00:00Z")
            }
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(82),
      unidadesDefectuosas: NumberInt(18),
      tasaDefectos: 21.95
    },
    decision: { supervisor: "Héctor Navarro Pino", fecha: ISODate("2026-09-07T03:00:00Z") }
  },
  {
    _id: "L-JUG10-2609-01",
    idLote: NumberInt(17),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "JUG-NAR-1L", nombre: "Néctar de naranja 1 L", categoria: "Bebidas" },
    linea: { nombre: "Envasado de jugos", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-09-07T00:00:00Z"),
    cantidadUnidades: NumberInt(2200),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-09-07T14:00:00Z"),
        inspector: "Diana Mejía Lazo",
        cantidadMuestra: NumberInt(125),
        resultado: "Observado",
        observacion: "Defecto menor; se recomienda seguimiento",
        resultados: [
          {
            criterio: "pH del néctar",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 3.49,
            unidadMedida: "pH"
          }
        ],
        defectos: [
          {
            tipo: "Peso fuera de rango",
            severidad: "Grave",
            cantidadAfectada: NumberInt(2),
            observacion: "Defecto menor dentro de la tolerancia"
          }
        ]
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-07T20:00:00Z"),
        inspector: "Diana Mejía Lazo",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Volumen de llenado",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 999.37,
            unidadMedida: "ml"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(250),
      unidadesDefectuosas: NumberInt(2),
      tasaDefectos: 0.8
    },
    decision: { supervisor: "Héctor Navarro Pino", fecha: ISODate("2026-09-08T03:00:00Z") }
  },
  {
    _id: "L-ENV02-2609-01",
    idLote: NumberInt(18),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-1000", nombre: "Envase PP 1000 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-09-09T00:00:00Z"),
    cantidadUnidades: NumberInt(5500),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-09-09T13:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 1.11,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-10T08:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso del envase",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 35.78,
            unidadMedida: "g"
          },
          {
            criterio: "Apariencia",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(100),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-09-10T14:00:00Z") }
  },
  {
    _id: "L-BOT04-2609-01",
    idLote: NumberInt(19),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "BOT-2500", nombre: "Botella PET 2.5 L", categoria: "Botellas" },
    linea: { nombre: "Soplado de botellas", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-09-11T00:00:00Z"),
    cantidadUnidades: NumberInt(6400),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-09-12T03:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(80),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 0.27,
            unidadMedida: "mm"
          }
        ],
        defectos: [
          {
            tipo: "Espesor insuficiente",
            severidad: "Crítico",
            cantidadAfectada: NumberInt(23),
            observacion: "Detectado al evaluar «Espesor de pared»",
            accionCorrectiva: {
              descripcion: "Recalibrar temperatura y presión de soplado",
              responsable: "Carlos Mendoza Ríos",
              fechaInicio: ISODate("2026-09-13T00:00:00Z"),
              fechaLimite: ISODate("2026-09-23T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-09-20T00:00:00Z")
            }
          }
        ]
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-12T19:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(80),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Resistencia a presión",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 10.33,
            unidadMedida: "bar"
          },
          {
            criterio: "Transparencia",
            tipoEvaluacion: "Cualitativo",
            cumple: false,
            valorObservado: "Defectos visibles en la muestra"
          }
        ],
        defectos: [
          {
            tipo: "Burbujas",
            severidad: "Grave",
            cantidadAfectada: NumberInt(15),
            observacion: "Detectado al evaluar «Transparencia»",
            accionCorrectiva: {
              descripcion: "Revisar el secado de la resina antes del uso",
              responsable: "Patricia Salazar Cueva",
              fechaInicio: ISODate("2026-09-13T00:00:00Z"),
              fechaLimite: ISODate("2026-09-27T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-09-25T00:00:00Z")
            }
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(160),
      unidadesDefectuosas: NumberInt(38),
      tasaDefectos: 23.75
    },
    decision: { supervisor: "Carlos Mendoza Ríos", fecha: ISODate("2026-09-13T03:00:00Z") }
  },
  {
    _id: "L-POL07-2609-01",
    idLote: NumberInt(20),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "POL-ALG-L", nombre: "Polo algodón talla L", categoria: "Prendas" },
    linea: { nombre: "Confección de polos", planta: "Taller Gamarra" },
    fechaFabricacion: ISODate("2026-09-13T00:00:00Z"),
    cantidadUnidades: NumberInt(1000),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-09-13T22:00:00Z"),
        inspector: "Pedro Gómez Rojas",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Gramaje de tela",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 166.47,
            unidadMedida: "g/m2"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-14T00:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(125),
        resultado: "Observado",
        observacion: "Defecto menor; se recomienda seguimiento",
        resultados: [
          {
            criterio: "Largo de prenda",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 73.61,
            unidadMedida: "cm"
          },
          {
            criterio: "Costuras",
            tipoEvaluacion: "Cualitativo",
            cumple: false,
            valorObservado: "Defectos visibles en la muestra"
          }
        ],
        defectos: [
          {
            tipo: "Costura irregular",
            severidad: "Leve",
            cantidadAfectada: NumberInt(11),
            observacion: "Detectado al evaluar «Costuras»"
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(250),
      unidadesDefectuosas: NumberInt(11),
      tasaDefectos: 4.4
    },
    decision: { supervisor: "Ana Torres Vega", fecha: ISODate("2026-09-15T02:00:00Z") }
  },
  {
    _id: "L-CAM08-2609-01",
    idLote: NumberInt(21),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "CAM-OXF-M", nombre: "Camisa oxford talla M", categoria: "Prendas" },
    linea: { nombre: "Confección de camisas", planta: "Planta Ate" },
    fechaFabricacion: ISODate("2026-09-16T00:00:00Z"),
    cantidadUnidades: NumberInt(1000),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-09-16T16:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Tono de color",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-17T06:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Largo de manga",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 62.74,
            unidadMedida: "cm"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(100),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Ricardo Flores Medina", fecha: ISODate("2026-09-17T19:00:00Z") }
  },
  {
    _id: "L-MER11-2609-01",
    idLote: NumberInt(22),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "MER-FRE-300", nombre: "Mermelada de fresa 300 g", categoria: "Conservas" },
    linea: { nombre: "Elaboración de mermeladas", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-09-19T00:00:00Z"),
    cantidadUnidades: NumberInt(2100),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-09-19T20:00:00Z"),
        inspector: "Julia Campos Ortiz",
        cantidadMuestra: NumberInt(50),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Grados Brix",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 68.91,
            unidadMedida: "°Bx"
          }
        ],
        defectos: [
          {
            tipo: "Peso fuera de rango",
            severidad: "Grave",
            cantidadAfectada: NumberInt(13),
            observacion: "Detectado al evaluar «Grados Brix»",
            accionCorrectiva: {
              descripcion: "Recalibrar la dosificadora y la balanza",
              responsable: "Héctor Navarro Pino",
              fechaInicio: ISODate("2026-09-20T00:00:00Z"),
              fechaLimite: ISODate("2026-09-25T00:00:00Z"),
              estado: "En proceso"
            }
          }
        ]
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-20T00:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(125),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Peso neto",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 307.36,
            unidadMedida: "g"
          },
          {
            criterio: "Sellado de tapa",
            tipoEvaluacion: "Cualitativo",
            cumple: false,
            valorObservado: "Defectos visibles en la muestra"
          }
        ],
        defectos: [
          {
            tipo: "Peso fuera de rango",
            severidad: "Grave",
            cantidadAfectada: NumberInt(9),
            observacion: "Detectado al evaluar «Peso neto»",
            accionCorrectiva: {
              descripcion: "Recalibrar la dosificadora y la balanza",
              responsable: "Carmen Rivas León",
              fechaInicio: ISODate("2026-09-21T00:00:00Z"),
              fechaLimite: ISODate("2026-10-01T00:00:00Z"),
              estado: "En proceso"
            }
          },
          {
            tipo: "Sellado defectuoso",
            severidad: "Crítico",
            cantidadAfectada: NumberInt(31),
            observacion: "Detectado al evaluar «Sellado de tapa»",
            accionCorrectiva: {
              descripcion: "Revisar la selladora y cambiar empaquetaduras",
              responsable: "Héctor Navarro Pino",
              fechaInicio: ISODate("2026-09-21T00:00:00Z"),
              fechaLimite: ISODate("2026-09-28T00:00:00Z"),
              estado: "Pendiente"
            }
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(175),
      unidadesDefectuosas: NumberInt(53),
      tasaDefectos: 30.29
    },
    decision: { supervisor: "Carmen Rivas León", fecha: ISODate("2026-09-20T11:00:00Z") }
  },
  {
    _id: "L-ENV01-2609-01",
    idLote: NumberInt(23),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-500", nombre: "Envase PP 500 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-09-21T00:00:00Z"),
    cantidadUnidades: NumberInt(5400),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-09-21T20:00:00Z"),
        inspector: "Miguel Huerta Ramos",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Índice de fluidez de la resina",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 11.36,
            unidadMedida: "g/10 min"
          }
        ],
        defectos: []
      },
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-09-22T08:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.89,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-22T20:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso del envase",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 18.8,
            unidadMedida: "g"
          },
          {
            criterio: "Ajuste de tapa",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(3),
      unidadesInspeccionadas: NumberInt(180),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-09-23T19:00:00Z") }
  },
  {
    _id: "L-BOT03-2609-01",
    idLote: NumberInt(24),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "BOT-625", nombre: "Botella PET 625 ml", categoria: "Botellas" },
    linea: { nombre: "Soplado de botellas", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-09-22T00:00:00Z"),
    cantidadUnidades: NumberInt(6600),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-09-23T02:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Humedad de la resina PET",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.01,
            unidadMedida: "%"
          }
        ],
        defectos: []
      },
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-09-23T13:00:00Z"),
        inspector: "Miguel Huerta Ramos",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.33,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-23T20:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Transparencia",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          },
          {
            criterio: "Volumen de llenado",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 627.07,
            unidadMedida: "ml"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(3),
      unidadesInspeccionadas: NumberInt(207),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-09-25T02:00:00Z") }
  },
  {
    _id: "L-TAP05-2609-02",
    idLote: NumberInt(25),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "TAP-28", nombre: "Tapa rosca 28 mm", categoria: "Tapas" },
    linea: { nombre: "Inyección de tapas", planta: "Planta Lurín" },
    fechaFabricacion: ISODate("2026-09-24T00:00:00Z"),
    cantidadUnidades: NumberInt(3500),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-09-24T16:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Diámetro interno",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 28.04,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-25T06:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Torque de apertura",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 14.35,
            unidadMedida: "lbf·in"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(112),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-09-26T12:00:00Z") }
  },
  {
    _id: "L-POL06-2609-02",
    idLote: NumberInt(26),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "POL-ALG-M", nombre: "Polo algodón talla M", categoria: "Prendas" },
    linea: { nombre: "Confección de polos", planta: "Taller Gamarra" },
    fechaFabricacion: ISODate("2026-09-28T00:00:00Z"),
    cantidadUnidades: NumberInt(1200),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-09-29T02:00:00Z"),
        inspector: "Pedro Gómez Rojas",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Gramaje de tela",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 170.85,
            unidadMedida: "g/m2"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-29T21:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Largo de prenda",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 70.74,
            unidadMedida: "cm"
          },
          { criterio: "Costuras", tipoEvaluacion: "Cualitativo", cumple: true, valorObservado: "Cumple la condición" }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(82),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Ana Torres Vega", fecha: ISODate("2026-09-30T22:00:00Z") }
  },
  {
    _id: "L-CON09-2609-02",
    idLote: NumberInt(27),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "CON-DUR-820", nombre: "Durazno en almíbar 820 g", categoria: "Conservas" },
    linea: { nombre: "Envasado de conservas", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-09-30T00:00:00Z"),
    cantidadUnidades: NumberInt(1500),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-09-30T15:00:00Z"),
        inspector: "Julia Campos Ortiz",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Grados Brix de la fruta",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 12.85,
            unidadMedida: "°Bx"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-09-30T17:00:00Z"),
        inspector: "Julia Campos Ortiz",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso neto",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 819.18,
            unidadMedida: "g"
          },
          {
            criterio: "Sellado de lata",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(100),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Carmen Rivas León", fecha: ISODate("2026-10-01T20:00:00Z") }
  },
  {
    _id: "L-JUG10-2610-01",
    idLote: NumberInt(28),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "JUG-NAR-1L", nombre: "Néctar de naranja 1 L", categoria: "Bebidas" },
    linea: { nombre: "Envasado de jugos", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-10-02T00:00:00Z"),
    cantidadUnidades: NumberInt(3000),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-10-02T12:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "pH del néctar",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 3.39,
            unidadMedida: "pH"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-02T17:00:00Z"),
        inspector: "Julia Campos Ortiz",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Volumen de llenado",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 1002.03,
            unidadMedida: "ml"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(82),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Carmen Rivas León", fecha: ISODate("2026-10-03T22:00:00Z") }
  },
  {
    _id: "L-ENV02-2610-01",
    idLote: NumberInt(29),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-1000", nombre: "Envase PP 1000 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-10-04T00:00:00Z"),
    cantidadUnidades: NumberInt(5200),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-10-04T14:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(50),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 0.84,
            unidadMedida: "mm"
          }
        ],
        defectos: [
          {
            tipo: "Espesor insuficiente",
            severidad: "Crítico",
            cantidadAfectada: NumberInt(9),
            observacion: "Detectado al evaluar «Espesor de pared»",
            accionCorrectiva: {
              descripcion: "Recalibrar temperatura y presión de soplado",
              responsable: "Patricia Salazar Cueva",
              fechaInicio: ISODate("2026-10-05T00:00:00Z"),
              fechaLimite: ISODate("2026-10-12T00:00:00Z"),
              estado: "Pendiente"
            }
          }
        ]
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-05T08:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(50),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Peso del envase",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 36.5,
            unidadMedida: "g"
          },
          {
            criterio: "Apariencia",
            tipoEvaluacion: "Cualitativo",
            cumple: false,
            valorObservado: "Defectos visibles en la muestra"
          }
        ],
        defectos: [
          {
            tipo: "Peso fuera de rango",
            severidad: "Grave",
            cantidadAfectada: NumberInt(13),
            observacion: "Detectado al evaluar «Peso del envase»",
            accionCorrectiva: {
              descripcion: "Recalibrar la dosificadora y la balanza",
              responsable: "Carlos Mendoza Ríos",
              fechaInicio: ISODate("2026-10-06T00:00:00Z"),
              fechaLimite: ISODate("2026-10-16T00:00:00Z"),
              estado: "Pendiente"
            }
          },
          {
            tipo: "Rebaba",
            severidad: "Leve",
            cantidadAfectada: NumberInt(4),
            observacion: "Detectado al evaluar «Apariencia»"
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(100),
      unidadesDefectuosas: NumberInt(26),
      tasaDefectos: 26.0
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-10-06T05:00:00Z") }
  },
  {
    _id: "L-BOT04-2610-01",
    idLote: NumberInt(30),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "BOT-2500", nombre: "Botella PET 2.5 L", categoria: "Botellas" },
    linea: { nombre: "Soplado de botellas", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-10-05T00:00:00Z"),
    cantidadUnidades: NumberInt(5900),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-10-05T10:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.34,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-06T00:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Resistencia a presión",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 9.98,
            unidadMedida: "bar"
          },
          {
            criterio: "Transparencia",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(250),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-10-06T23:00:00Z") }
  },
  {
    _id: "L-POL07-2610-01",
    idLote: NumberInt(31),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "POL-ALG-L", nombre: "Polo algodón talla L", categoria: "Prendas" },
    linea: { nombre: "Confección de polos", planta: "Taller Gamarra" },
    fechaFabricacion: ISODate("2026-10-08T00:00:00Z"),
    cantidadUnidades: NumberInt(1500),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-10-08T21:00:00Z"),
        inspector: "Elena Vargas Díaz",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Gramaje de tela",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 171.38,
            unidadMedida: "g/m2"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-09T06:00:00Z"),
        inspector: "Pedro Gómez Rojas",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Largo de prenda",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 74.13,
            unidadMedida: "cm"
          },
          { criterio: "Costuras", tipoEvaluacion: "Cualitativo", cumple: true, valorObservado: "Cumple la condición" }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(130),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Ricardo Flores Medina", fecha: ISODate("2026-10-10T05:00:00Z") }
  },
  {
    _id: "L-CAM08-2610-01",
    idLote: NumberInt(32),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "CAM-OXF-M", nombre: "Camisa oxford talla M", categoria: "Prendas" },
    linea: { nombre: "Confección de camisas", planta: "Planta Ate" },
    fechaFabricacion: ISODate("2026-10-11T00:00:00Z"),
    cantidadUnidades: NumberInt(1700),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-10-11T23:00:00Z"),
        inspector: "Elena Vargas Díaz",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Tono de color",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-12T09:00:00Z"),
        inspector: "Pedro Gómez Rojas",
        cantidadMuestra: NumberInt(50),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Largo de manga",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 60.64,
            unidadMedida: "cm"
          }
        ],
        defectos: [
          {
            tipo: "Medida fuera de tolerancia",
            severidad: "Grave",
            cantidadAfectada: NumberInt(11),
            observacion: "Detectado al evaluar «Largo de manga»",
            accionCorrectiva: {
              descripcion: "Recalibrar plantillas y equipos de medición",
              responsable: "Ana Torres Vega",
              fechaInicio: ISODate("2026-10-13T00:00:00Z"),
              fechaLimite: ISODate("2026-10-20T00:00:00Z"),
              estado: "En proceso"
            }
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(100),
      unidadesDefectuosas: NumberInt(11),
      tasaDefectos: 11.0
    },
    decision: { supervisor: "Ricardo Flores Medina", fecha: ISODate("2026-10-13T08:00:00Z") }
  },
  {
    _id: "L-MER11-2610-01",
    idLote: NumberInt(33),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "MER-FRE-300", nombre: "Mermelada de fresa 300 g", categoria: "Conservas" },
    linea: { nombre: "Elaboración de mermeladas", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-10-13T00:00:00Z"),
    cantidadUnidades: NumberInt(1600),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-10-14T03:00:00Z"),
        inspector: "Julia Campos Ortiz",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Grados Brix",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 65.55,
            unidadMedida: "°Bx"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-14T23:00:00Z"),
        inspector: "Julia Campos Ortiz",
        cantidadMuestra: NumberInt(32),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Peso neto",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 303.45,
            unidadMedida: "g"
          },
          {
            criterio: "Sellado de tapa",
            tipoEvaluacion: "Cualitativo",
            cumple: false,
            valorObservado: "Defectos visibles en la muestra"
          }
        ],
        defectos: [
          {
            tipo: "Sellado defectuoso",
            severidad: "Crítico",
            cantidadAfectada: NumberInt(4),
            observacion: "Detectado al evaluar «Sellado de tapa»",
            accionCorrectiva: {
              descripcion: "Revisar la selladora y cambiar empaquetaduras",
              responsable: "Carmen Rivas León",
              fechaInicio: ISODate("2026-10-15T00:00:00Z"),
              fechaLimite: ISODate("2026-10-25T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-10-19T00:00:00Z")
            }
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(82),
      unidadesDefectuosas: NumberInt(4),
      tasaDefectos: 4.88
    },
    decision: { supervisor: "Héctor Navarro Pino", fecha: ISODate("2026-10-15T08:00:00Z") }
  },
  {
    _id: "L-ENV01-2610-01",
    idLote: NumberInt(34),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-500", nombre: "Envase PP 500 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-10-14T00:00:00Z"),
    cantidadUnidades: NumberInt(4600),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-10-14T15:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Índice de fluidez de la resina",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 11.56,
            unidadMedida: "g/10 min"
          }
        ],
        defectos: []
      },
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-10-15T10:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.94,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-15T17:00:00Z"),
        inspector: "Miguel Huerta Ramos",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso del envase",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 18.95,
            unidadMedida: "g"
          },
          {
            criterio: "Ajuste de tapa",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(3),
      unidadesInspeccionadas: NumberInt(285),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Carlos Mendoza Ríos", fecha: ISODate("2026-10-16T17:00:00Z") }
  },
  {
    _id: "L-BOT03-2610-01",
    idLote: NumberInt(35),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "BOT-625", nombre: "Botella PET 625 ml", categoria: "Botellas" },
    linea: { nombre: "Soplado de botellas", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-10-17T00:00:00Z"),
    cantidadUnidades: NumberInt(6100),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-10-17T21:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Humedad de la resina PET",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.01,
            unidadMedida: "%"
          }
        ],
        defectos: []
      },
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-10-18T06:00:00Z"),
        inspector: "Miguel Huerta Ramos",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.31,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-18T15:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Transparencia",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          },
          {
            criterio: "Volumen de llenado",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 625.96,
            unidadMedida: "ml"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(3),
      unidadesInspeccionadas: NumberInt(225),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-10-19T21:00:00Z") }
  },
  {
    _id: "L-TAP05-2610-01",
    idLote: NumberInt(36),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "TAP-28", nombre: "Tapa rosca 28 mm", categoria: "Tapas" },
    linea: { nombre: "Inyección de tapas", planta: "Planta Lurín" },
    fechaFabricacion: ISODate("2026-10-19T00:00:00Z"),
    cantidadUnidades: NumberInt(3300),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-10-19T11:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(80),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Diámetro interno",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 28.29,
            unidadMedida: "mm"
          }
        ],
        defectos: [
          {
            tipo: "Medida fuera de tolerancia",
            severidad: "Grave",
            cantidadAfectada: NumberInt(12),
            observacion: "Detectado al evaluar «Diámetro interno»",
            accionCorrectiva: {
              descripcion: "Recalibrar plantillas y equipos de medición",
              responsable: "Carlos Mendoza Ríos",
              fechaInicio: ISODate("2026-10-20T00:00:00Z"),
              fechaLimite: ISODate("2026-11-03T00:00:00Z"),
              estado: "En proceso"
            }
          }
        ]
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-20T01:00:00Z"),
        inspector: "Miguel Huerta Ramos",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Torque de apertura",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 15.92,
            unidadMedida: "lbf·in"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(160),
      unidadesDefectuosas: NumberInt(12),
      tasaDefectos: 7.5
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-10-20T06:00:00Z") }
  },
  {
    _id: "L-POL06-2610-01",
    idLote: NumberInt(37),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "POL-ALG-M", nombre: "Polo algodón talla M", categoria: "Prendas" },
    linea: { nombre: "Confección de polos", planta: "Taller Gamarra" },
    fechaFabricacion: ISODate("2026-10-21T00:00:00Z"),
    cantidadUnidades: NumberInt(1500),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-10-21T17:00:00Z"),
        inspector: "Pedro Gómez Rojas",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Gramaje de tela",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 177.98,
            unidadMedida: "g/m2"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-22T07:00:00Z"),
        inspector: "Elena Vargas Díaz",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Largo de prenda",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 71.25,
            unidadMedida: "cm"
          },
          { criterio: "Costuras", tipoEvaluacion: "Cualitativo", cumple: true, valorObservado: "Cumple la condición" }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(100),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Ricardo Flores Medina", fecha: ISODate("2026-10-22T23:00:00Z") }
  },
  {
    _id: "L-CON09-2610-01",
    idLote: NumberInt(38),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "CON-DUR-820", nombre: "Durazno en almíbar 820 g", categoria: "Conservas" },
    linea: { nombre: "Envasado de conservas", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-10-24T00:00:00Z"),
    cantidadUnidades: NumberInt(1400),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-10-25T04:00:00Z"),
        inspector: "Julia Campos Ortiz",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Grados Brix de la fruta",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 12.67,
            unidadMedida: "°Bx"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-25T12:00:00Z"),
        inspector: "Diana Mejía Lazo",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso neto",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 819.43,
            unidadMedida: "g"
          },
          {
            criterio: "Sellado de lata",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(157),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Héctor Navarro Pino", fecha: ISODate("2026-10-26T08:00:00Z") }
  },
  {
    _id: "L-JUG10-2610-02",
    idLote: NumberInt(39),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "JUG-NAR-1L", nombre: "Néctar de naranja 1 L", categoria: "Bebidas" },
    linea: { nombre: "Envasado de jugos", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-10-25T00:00:00Z"),
    cantidadUnidades: NumberInt(2400),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-10-26T02:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "pH del néctar",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 3.56,
            unidadMedida: "pH"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-26T20:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Volumen de llenado",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 998.27,
            unidadMedida: "ml"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(82),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Carmen Rivas León", fecha: ISODate("2026-10-27T11:00:00Z") }
  },
  {
    _id: "L-ENV02-2610-02",
    idLote: NumberInt(40),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-1000", nombre: "Envase PP 1000 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-10-27T00:00:00Z"),
    cantidadUnidades: NumberInt(5000),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-10-28T04:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.98,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-28T08:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso del envase",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 34.39,
            unidadMedida: "g"
          },
          {
            criterio: "Apariencia",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(157),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-10-29T01:00:00Z") }
  },
  {
    _id: "L-BOT04-2610-02",
    idLote: NumberInt(41),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "BOT-2500", nombre: "Botella PET 2.5 L", categoria: "Botellas" },
    linea: { nombre: "Soplado de botellas", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-10-30T00:00:00Z"),
    cantidadUnidades: NumberInt(6400),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-10-30T23:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.41,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-10-31T18:00:00Z"),
        inspector: "Miguel Huerta Ramos",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Resistencia a presión",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 9.29,
            unidadMedida: "bar"
          },
          {
            criterio: "Transparencia",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(157),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Patricia Salazar Cueva", fecha: ISODate("2026-10-31T23:00:00Z") }
  },
  {
    _id: "L-POL07-2611-01",
    idLote: NumberInt(42),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "POL-ALG-L", nombre: "Polo algodón talla L", categoria: "Prendas" },
    linea: { nombre: "Confección de polos", planta: "Taller Gamarra" },
    fechaFabricacion: ISODate("2026-11-02T00:00:00Z"),
    cantidadUnidades: NumberInt(1000),
    estado: "Rechazado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-11-02T16:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(32),
        resultado: "No conforme",
        observacion: "Se detectaron incumplimientos en la muestra",
        resultados: [
          {
            criterio: "Gramaje de tela",
            tipoEvaluacion: "Cuantitativo",
            cumple: false,
            valorMedido: 184.47,
            unidadMedida: "g/m2"
          }
        ],
        defectos: [
          {
            tipo: "Medida fuera de tolerancia",
            severidad: "Grave",
            cantidadAfectada: NumberInt(9),
            observacion: "Detectado al evaluar «Gramaje de tela»",
            accionCorrectiva: {
              descripcion: "Recalibrar plantillas y equipos de medición",
              responsable: "Ana Torres Vega",
              fechaInicio: ISODate("2026-11-03T00:00:00Z"),
              fechaLimite: ISODate("2026-11-17T00:00:00Z"),
              estado: "Cerrada",
              fechaCierre: ISODate("2026-11-15T00:00:00Z")
            }
          }
        ]
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-11-02T20:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Largo de prenda",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 73.64,
            unidadMedida: "cm"
          },
          { criterio: "Costuras", tipoEvaluacion: "Cualitativo", cumple: true, valorObservado: "Cumple la condición" }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(82),
      unidadesDefectuosas: NumberInt(9),
      tasaDefectos: 10.98
    },
    decision: { supervisor: "Ricardo Flores Medina", fecha: ISODate("2026-11-03T22:00:00Z") }
  },
  {
    _id: "L-CAM08-2611-01",
    idLote: NumberInt(43),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "CAM-OXF-M", nombre: "Camisa oxford talla M", categoria: "Prendas" },
    linea: { nombre: "Confección de camisas", planta: "Planta Ate" },
    fechaFabricacion: ISODate("2026-11-04T00:00:00Z"),
    cantidadUnidades: NumberInt(1100),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-11-04T21:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Tono de color",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-11-05T11:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Largo de manga",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 61.34,
            unidadMedida: "cm"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(82),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Ana Torres Vega", fecha: ISODate("2026-11-05T14:00:00Z") }
  },
  {
    _id: "L-MER11-2611-01",
    idLote: NumberInt(44),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "MER-FRE-300", nombre: "Mermelada de fresa 300 g", categoria: "Conservas" },
    linea: { nombre: "Elaboración de mermeladas", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-11-06T00:00:00Z"),
    cantidadUnidades: NumberInt(1500),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-11-06T23:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Grados Brix",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 66,
            unidadMedida: "°Bx"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-11-07T03:00:00Z"),
        inspector: "Julia Campos Ortiz",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso neto",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 300.01,
            unidadMedida: "g"
          },
          {
            criterio: "Sellado de tapa",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(157),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Carmen Rivas León", fecha: ISODate("2026-11-07T08:00:00Z") }
  },
  {
    _id: "L-CAM08-2611-02",
    idLote: NumberInt(45),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "CAM-OXF-M", nombre: "Camisa oxford talla M", categoria: "Prendas" },
    linea: { nombre: "Confección de camisas", planta: "Planta Ate" },
    fechaFabricacion: ISODate("2026-11-08T00:00:00Z"),
    cantidadUnidades: NumberInt(1100),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-11-08T13:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Tono de color",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-11-08T19:00:00Z"),
        inspector: "Elena Vargas Díaz",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Largo de manga",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 62.02,
            unidadMedida: "cm"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(205),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Ricardo Flores Medina", fecha: ISODate("2026-11-09T05:00:00Z") }
  },
  {
    _id: "L-JUG10-2611-01",
    idLote: NumberInt(46),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "JUG-NAR-1L", nombre: "Néctar de naranja 1 L", categoria: "Bebidas" },
    linea: { nombre: "Envasado de jugos", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-11-10T00:00:00Z"),
    cantidadUnidades: NumberInt(2800),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-11-10T21:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "pH del néctar",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 3.56,
            unidadMedida: "pH"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-11-11T06:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Volumen de llenado",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 997.27,
            unidadMedida: "ml"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(175),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Carmen Rivas León", fecha: ISODate("2026-11-12T10:00:00Z") }
  },
  {
    _id: "L-ENV02-2611-01",
    idLote: NumberInt(47),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-1000", nombre: "Envase PP 1000 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-11-13T00:00:00Z"),
    cantidadUnidades: NumberInt(4800),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-11-13T18:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 1.13,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-11-14T00:00:00Z"),
        inspector: "Miguel Huerta Ramos",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso del envase",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 34.57,
            unidadMedida: "g"
          },
          {
            criterio: "Apariencia",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(64),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Carlos Mendoza Ríos", fecha: ISODate("2026-11-15T02:00:00Z") }
  },
  {
    _id: "L-ENV02-2611-02",
    idLote: NumberInt(48),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-1000", nombre: "Envase PP 1000 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-11-14T00:00:00Z"),
    cantidadUnidades: NumberInt(5500),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-11-15T04:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(125),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 0.99,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-11-15T20:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(32),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso del envase",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 34.55,
            unidadMedida: "g"
          },
          {
            criterio: "Apariencia",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(157),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Carlos Mendoza Ríos", fecha: ISODate("2026-11-16T05:00:00Z") }
  },
  {
    _id: "L-MER11-2611-02",
    idLote: NumberInt(49),
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    producto: { codigo: "MER-FRE-300", nombre: "Mermelada de fresa 300 g", categoria: "Conservas" },
    linea: { nombre: "Elaboración de mermeladas", planta: "Planta Huaral" },
    fechaFabricacion: ISODate("2026-11-16T00:00:00Z"),
    cantidadUnidades: NumberInt(1600),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-11-17T02:00:00Z"),
        inspector: "Raúl Espinoza Cruz",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Grados Brix",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 66.1,
            unidadMedida: "°Bx"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-11-17T21:00:00Z"),
        inspector: "Diana Mejía Lazo",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Peso neto",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 302.26,
            unidadMedida: "g"
          },
          {
            criterio: "Sellado de tapa",
            tipoEvaluacion: "Cualitativo",
            cumple: true,
            valorObservado: "Cumple la condición"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(160),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    },
    decision: { supervisor: "Héctor Navarro Pino", fecha: ISODate("2026-11-18T13:00:00Z") }
  },
  {
    _id: "L-POL06-2611-01",
    idLote: NumberInt(50),
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    producto: { codigo: "POL-ALG-M", nombre: "Polo algodón talla M", categoria: "Prendas" },
    linea: { nombre: "Confección de polos", planta: "Taller Gamarra" },
    fechaFabricacion: ISODate("2026-11-19T00:00:00Z"),
    cantidadUnidades: NumberInt(900),
    estado: "Aprobado",
    inspecciones: [
      {
        etapa: "Materia prima",
        orden: NumberInt(1),
        fecha: ISODate("2026-11-19T11:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Gramaje de tela",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 174.45,
            unidadMedida: "g/m2"
          }
        ],
        defectos: []
      },
      {
        etapa: "Producto terminado",
        orden: NumberInt(3),
        fecha: ISODate("2026-11-19T20:00:00Z"),
        inspector: "Sofía Ramos Aguilar",
        cantidadMuestra: NumberInt(32),
        resultado: "Observado",
        observacion: "Defecto menor; se recomienda seguimiento",
        resultados: [
          {
            criterio: "Largo de prenda",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 70.92,
            unidadMedida: "cm"
          },
          {
            criterio: "Costuras",
            tipoEvaluacion: "Cualitativo",
            cumple: false,
            valorObservado: "Defectos visibles en la muestra"
          }
        ],
        defectos: [
          {
            tipo: "Costura irregular",
            severidad: "Leve",
            cantidadAfectada: NumberInt(5),
            observacion: "Detectado al evaluar «Costuras»"
          }
        ]
      }
    ],
    resumen: {
      inspecciones: NumberInt(2),
      unidadesInspeccionadas: NumberInt(82),
      unidadesDefectuosas: NumberInt(5),
      tasaDefectos: 6.1
    },
    decision: { supervisor: "Ana Torres Vega", fecha: ISODate("2026-11-21T02:00:00Z") }
  },
  {
    _id: "L-ENV02-2611-03",
    idLote: NumberInt(51),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-1000", nombre: "Envase PP 1000 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-11-22T00:00:00Z"),
    cantidadUnidades: NumberInt(5300),
    estado: "Pendiente",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-11-22T10:00:00Z"),
        inspector: "Lucía Chávez Torres",
        cantidadMuestra: NumberInt(80),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 1.13,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(1),
      unidadesInspeccionadas: NumberInt(80),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    }
  },
  {
    _id: "L-ENV02-2611-04",
    idLote: NumberInt(52),
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    producto: { codigo: "ENV-1000", nombre: "Envase PP 1000 ml", categoria: "Envases" },
    linea: { nombre: "Inyección de envases 1", planta: "Planta Callao" },
    fechaFabricacion: ISODate("2026-11-24T00:00:00Z"),
    cantidadUnidades: NumberInt(5400),
    estado: "Pendiente",
    inspecciones: [
      {
        etapa: "En proceso",
        orden: NumberInt(2),
        fecha: ISODate("2026-11-25T03:00:00Z"),
        inspector: "Luis Paredes Soto",
        cantidadMuestra: NumberInt(50),
        resultado: "Conforme",
        observacion: "Muestra dentro de tolerancias",
        resultados: [
          {
            criterio: "Espesor de pared",
            tipoEvaluacion: "Cuantitativo",
            cumple: true,
            valorMedido: 1.05,
            unidadMedida: "mm"
          }
        ],
        defectos: []
      }
    ],
    resumen: {
      inspecciones: NumberInt(1),
      unidadesInspeccionadas: NumberInt(50),
      unidadesDefectuosas: NumberInt(0),
      tasaDefectos: 0.0
    }
  }
]);

// ---------- Carga de fichasProducto: 11 documentos ----------
db.fichasProducto.insertMany([
  {
    _id: "ENV-500",
    nombre: "Envase PP 500 ml",
    descripcion: "Envase de polipropileno con tapa",
    categoria: "Envases",
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    especificaciones: { material: "Polipropileno (PP)", capacidadMl: 500, color: "Transparente", aptoMicroondas: true },
    criterios: [
      {
        etapa: "Materia prima",
        nombre: "Índice de fluidez de la resina",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Índice de fluidez entre 10 y 14 g/10 min",
        minimo: 10,
        maximo: 14,
        unidad: "g/10 min"
      },
      {
        etapa: "En proceso",
        nombre: "Espesor de pared",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Espesor entre 0.8 mm y 1.0 mm",
        minimo: 0.8,
        maximo: 1,
        unidad: "mm"
      },
      {
        etapa: "Producto terminado",
        nombre: "Peso del envase",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Peso entre 18.5 g y 19.5 g",
        minimo: 18.5,
        maximo: 19.5,
        unidad: "g"
      },
      {
        etapa: "Producto terminado",
        nombre: "Ajuste de tapa",
        tipoEvaluacion: "Cualitativo",
        condicion: "La tapa cierra sin holgura ni fugas"
      }
    ],
    totalReclamos: NumberInt(3),
    ultimosReclamos: [
      { reclamoId: "R-0018", fecha: ISODate("2026-10-21T00:00:00Z"), motivo: "Empaque dañado", estado: "Cerrado" },
      { reclamoId: "R-0014", fecha: ISODate("2026-10-04T00:00:00Z"), motivo: "Empaque dañado", estado: "Cerrado" },
      {
        reclamoId: "R-0006",
        fecha: ISODate("2026-09-10T00:00:00Z"),
        motivo: "Cantidad incompleta",
        estado: "Cerrado"
      }
    ],
    version: NumberInt(1),
    actualizado: ISODate("2026-11-20T10:00:00Z")
  },
  {
    _id: "ENV-1000",
    nombre: "Envase PP 1000 ml",
    descripcion: "Envase de polipropileno de un litro",
    categoria: "Envases",
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    especificaciones: { material: "Polipropileno (PP)", capacidadMl: 1000, color: "Transparente", aptoMicroondas: true },
    criterios: [
      {
        etapa: "En proceso",
        nombre: "Espesor de pared",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Espesor entre 0.9 mm y 1.2 mm",
        minimo: 0.9,
        maximo: 1.2,
        unidad: "mm"
      },
      {
        etapa: "Producto terminado",
        nombre: "Peso del envase",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Peso entre 34 g y 36 g",
        minimo: 34,
        maximo: 36,
        unidad: "g"
      },
      {
        etapa: "Producto terminado",
        nombre: "Apariencia",
        tipoEvaluacion: "Cualitativo",
        condicion: "Sin rebabas, manchas ni deformaciones"
      }
    ],
    totalReclamos: NumberInt(1),
    ultimosReclamos: [
      {
        reclamoId: "R-0024",
        fecha: ISODate("2026-11-22T00:00:00Z"),
        motivo: "Producto defectuoso",
        estado: "En atención"
      }
    ],
    version: NumberInt(1),
    actualizado: ISODate("2026-11-20T10:00:00Z")
  },
  {
    _id: "BOT-625",
    nombre: "Botella PET 625 ml",
    descripcion: "Botella transparente para agua",
    categoria: "Botellas",
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    especificaciones: { material: "PET", capacidadMl: 625, pesoPreformaG: 14.5, tipoCuello: "PCO 1881" },
    criterios: [
      {
        etapa: "Materia prima",
        nombre: "Humedad de la resina PET",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Humedad máxima de 0.02 %",
        minimo: 0,
        maximo: 0.02,
        unidad: "%"
      },
      {
        etapa: "En proceso",
        nombre: "Espesor de pared",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Espesor entre 0.25 mm y 0.35 mm",
        minimo: 0.25,
        maximo: 0.35,
        unidad: "mm"
      },
      {
        etapa: "Producto terminado",
        nombre: "Transparencia",
        tipoEvaluacion: "Cualitativo",
        condicion: "Sin manchas, burbujas ni opacidad"
      },
      {
        etapa: "Producto terminado",
        nombre: "Volumen de llenado",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Volumen entre 620 ml y 630 ml",
        minimo: 620,
        maximo: 630,
        unidad: "ml"
      }
    ],
    totalReclamos: NumberInt(3),
    ultimosReclamos: [
      {
        reclamoId: "R-0019",
        fecha: ISODate("2026-10-24T00:00:00Z"),
        motivo: "Producto defectuoso",
        estado: "Cerrado"
      },
      {
        reclamoId: "R-0016",
        fecha: ISODate("2026-10-03T00:00:00Z"),
        motivo: "Medidas incorrectas",
        estado: "Cerrado"
      },
      {
        reclamoId: "R-0015",
        fecha: ISODate("2026-09-30T00:00:00Z"),
        motivo: "Medidas incorrectas",
        estado: "Cerrado"
      }
    ],
    version: NumberInt(1),
    actualizado: ISODate("2026-11-20T10:00:00Z")
  },
  {
    _id: "BOT-2500",
    nombre: "Botella PET 2.5 L",
    descripcion: "Botella para gaseosa familiar",
    categoria: "Botellas",
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    especificaciones: { material: "PET", capacidadMl: 2500, pesoPreformaG: 48, tipoCuello: "PCO 1881", presionMaximaBar: 12 },
    criterios: [
      {
        etapa: "En proceso",
        nombre: "Espesor de pared",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Espesor entre 0.30 mm y 0.42 mm",
        minimo: 0.3,
        maximo: 0.42,
        unidad: "mm"
      },
      {
        etapa: "Producto terminado",
        nombre: "Resistencia a presión",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Resiste entre 8 y 12 bar sin deformarse",
        minimo: 8,
        maximo: 12,
        unidad: "bar"
      },
      {
        etapa: "Producto terminado",
        nombre: "Transparencia",
        tipoEvaluacion: "Cualitativo",
        condicion: "Sin manchas, burbujas ni opacidad"
      }
    ],
    totalReclamos: NumberInt(4),
    ultimosReclamos: [
      {
        reclamoId: "R-0021",
        fecha: ISODate("2026-11-12T00:00:00Z"),
        motivo: "Cantidad incompleta",
        estado: "Cerrado"
      },
      {
        reclamoId: "R-0020",
        fecha: ISODate("2026-11-10T00:00:00Z"),
        motivo: "Medidas incorrectas",
        estado: "Cerrado"
      },
      {
        reclamoId: "R-0017",
        fecha: ISODate("2026-10-15T00:00:00Z"),
        motivo: "Producto defectuoso",
        estado: "Cerrado"
      }
    ],
    version: NumberInt(1),
    actualizado: ISODate("2026-11-20T10:00:00Z")
  },
  {
    _id: "TAP-28",
    nombre: "Tapa rosca 28 mm",
    descripcion: "Tapa de polietileno para botella PET",
    categoria: "Tapas",
    empresa: { ruc: "20601234561", razonSocial: "Plásticos Andinos S.A.C." },
    especificaciones: { material: "Polietileno de alta densidad", diametroMm: 28, colores: ["Azul", "Blanco", "Rojo"] },
    criterios: [
      {
        etapa: "En proceso",
        nombre: "Diámetro interno",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Diámetro entre 27.8 mm y 28.2 mm",
        minimo: 27.8,
        maximo: 28.2,
        unidad: "mm"
      },
      {
        etapa: "Producto terminado",
        nombre: "Torque de apertura",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Torque entre 12 y 18 lbf·in",
        minimo: 12,
        maximo: 18,
        unidad: "lbf·in"
      }
    ],
    totalReclamos: NumberInt(2),
    ultimosReclamos: [
      {
        reclamoId: "R-0007",
        fecha: ISODate("2026-09-10T00:00:00Z"),
        motivo: "Medidas incorrectas",
        estado: "Cerrado"
      },
      {
        reclamoId: "R-0008",
        fecha: ISODate("2026-09-10T00:00:00Z"),
        motivo: "Producto defectuoso",
        estado: "Cerrado"
      }
    ],
    version: NumberInt(1),
    actualizado: ISODate("2026-11-20T10:00:00Z")
  },
  {
    _id: "POL-ALG-M",
    nombre: "Polo algodón talla M",
    descripcion: "Polo cuello redondo 100 % algodón",
    categoria: "Prendas",
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    especificaciones: { talla: "M", composicion: "100 % algodón", gramajeGm2: 170, colores: ["Blanco", "Negro", "Azul marino"] },
    criterios: [
      {
        etapa: "Materia prima",
        nombre: "Gramaje de tela",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Gramaje entre 160 y 180 g/m2",
        minimo: 160,
        maximo: 180,
        unidad: "g/m2"
      },
      {
        etapa: "Producto terminado",
        nombre: "Largo de prenda",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Largo entre 70 cm y 72 cm",
        minimo: 70,
        maximo: 72,
        unidad: "cm"
      },
      {
        etapa: "Producto terminado",
        nombre: "Costuras",
        tipoEvaluacion: "Cualitativo",
        condicion: "Costuras rectas, sin puntadas sueltas"
      }
    ],
    totalReclamos: NumberInt(2),
    ultimosReclamos: [
      {
        reclamoId: "R-0009",
        fecha: ISODate("2026-09-13T00:00:00Z"),
        motivo: "Medidas incorrectas",
        estado: "Cerrado"
      },
      {
        reclamoId: "R-0001",
        fecha: ISODate("2026-08-22T00:00:00Z"),
        motivo: "Medidas incorrectas",
        estado: "Cerrado"
      }
    ],
    version: NumberInt(1),
    actualizado: ISODate("2026-11-20T10:00:00Z")
  },
  {
    _id: "POL-ALG-L",
    nombre: "Polo algodón talla L",
    descripcion: "Polo cuello redondo 100 % algodón",
    categoria: "Prendas",
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    especificaciones: { talla: "L", composicion: "100 % algodón", gramajeGm2: 170, colores: ["Blanco", "Negro"] },
    criterios: [
      {
        etapa: "Materia prima",
        nombre: "Gramaje de tela",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Gramaje entre 160 y 180 g/m2",
        minimo: 160,
        maximo: 180,
        unidad: "g/m2"
      },
      {
        etapa: "Producto terminado",
        nombre: "Largo de prenda",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Largo entre 73 cm y 75 cm",
        minimo: 73,
        maximo: 75,
        unidad: "cm"
      },
      {
        etapa: "Producto terminado",
        nombre: "Costuras",
        tipoEvaluacion: "Cualitativo",
        condicion: "Costuras rectas, sin puntadas sueltas"
      }
    ],
    totalReclamos: NumberInt(2),
    ultimosReclamos: [
      {
        reclamoId: "R-0011",
        fecha: ISODate("2026-09-17T00:00:00Z"),
        motivo: "Medidas incorrectas",
        estado: "Cerrado"
      },
      {
        reclamoId: "R-0005",
        fecha: ISODate("2026-09-01T00:00:00Z"),
        motivo: "Producto defectuoso",
        estado: "Cerrado"
      }
    ],
    version: NumberInt(1),
    actualizado: ISODate("2026-11-20T10:00:00Z")
  },
  {
    _id: "CAM-OXF-M",
    nombre: "Camisa oxford talla M",
    descripcion: "Camisa manga larga de tela oxford",
    categoria: "Prendas",
    empresa: { ruc: "20609876542", razonSocial: "Textiles San Martín E.I.R.L." },
    especificaciones: { talla: "M", composicion: "60 % algodón, 40 % poliéster", tipoTela: "Oxford", manga: "Larga" },
    criterios: [
      {
        etapa: "En proceso",
        nombre: "Tono de color",
        tipoEvaluacion: "Cualitativo",
        condicion: "Color uniforme según muestra patrón"
      },
      {
        etapa: "Producto terminado",
        nombre: "Largo de manga",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Largo de manga entre 61 cm y 63 cm",
        minimo: 61,
        maximo: 63,
        unidad: "cm"
      }
    ],
    totalReclamos: NumberInt(2),
    ultimosReclamos: [
      {
        reclamoId: "R-0013",
        fecha: ISODate("2026-10-01T00:00:00Z"),
        motivo: "Medidas incorrectas",
        estado: "Cerrado"
      },
      {
        reclamoId: "R-0012",
        fecha: ISODate("2026-09-28T00:00:00Z"),
        motivo: "Producto defectuoso",
        estado: "Cerrado"
      }
    ],
    version: NumberInt(1),
    actualizado: ISODate("2026-11-20T10:00:00Z")
  },
  {
    _id: "CON-DUR-820",
    nombre: "Durazno en almíbar 820 g",
    descripcion: "Conserva de durazno en lata",
    categoria: "Conservas",
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    especificaciones: { pesoNetoG: 820, pesoEscurridoG: 480, vidaUtilDias: 730, registroSanitario: "J1234524N/NADVPL" },
    criterios: [
      {
        etapa: "Materia prima",
        nombre: "Grados Brix de la fruta",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Entre 10 y 14 °Bx",
        minimo: 10,
        maximo: 14,
        unidad: "°Bx"
      },
      {
        etapa: "Producto terminado",
        nombre: "Peso neto",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Peso neto entre 815 g y 830 g",
        minimo: 815,
        maximo: 830,
        unidad: "g"
      },
      {
        etapa: "Producto terminado",
        nombre: "Sellado de lata",
        tipoEvaluacion: "Cualitativo",
        condicion: "Doble cierre hermético sin abolladuras"
      }
    ],
    totalReclamos: NumberInt(2),
    ultimosReclamos: [
      {
        reclamoId: "R-0003",
        fecha: ISODate("2026-08-27T00:00:00Z"),
        motivo: "Cantidad incompleta",
        estado: "Cerrado"
      },
      {
        reclamoId: "R-0002",
        fecha: ISODate("2026-08-20T00:00:00Z"),
        motivo: "Medidas incorrectas",
        estado: "Cerrado"
      }
    ],
    version: NumberInt(1),
    actualizado: ISODate("2026-11-20T10:00:00Z")
  },
  {
    _id: "JUG-NAR-1L",
    nombre: "Néctar de naranja 1 L",
    descripcion: "Néctar de naranja en botella PET",
    categoria: "Bebidas",
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    especificaciones: { volumenMl: 1000, vidaUtilDias: 180, requiereRefrigeracion: false, registroSanitario: "E5512324N/NADVPL" },
    criterios: [
      {
        etapa: "En proceso",
        nombre: "pH del néctar",
        tipoEvaluacion: "Cuantitativo",
        condicion: "pH entre 3.2 y 3.8",
        minimo: 3.2,
        maximo: 3.8,
        unidad: "pH"
      },
      {
        etapa: "Producto terminado",
        nombre: "Volumen de llenado",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Volumen entre 995 ml y 1010 ml",
        minimo: 995,
        maximo: 1010,
        unidad: "ml"
      }
    ],
    totalReclamos: NumberInt(2),
    ultimosReclamos: [
      {
        reclamoId: "R-0023",
        fecha: ISODate("2026-11-18T00:00:00Z"),
        motivo: "Producto defectuoso",
        estado: "Abierto"
      },
      {
        reclamoId: "R-0010",
        fecha: ISODate("2026-09-13T00:00:00Z"),
        motivo: "Producto defectuoso",
        estado: "Cerrado"
      }
    ],
    version: NumberInt(1),
    actualizado: ISODate("2026-11-20T10:00:00Z")
  },
  {
    _id: "MER-FRE-300",
    nombre: "Mermelada de fresa 300 g",
    descripcion: "Mermelada en frasco de vidrio",
    categoria: "Conservas",
    empresa: { ruc: "20554433221", razonSocial: "Alimentos del Valle S.A.C." },
    especificaciones: { pesoNetoG: 300, vidaUtilDias: 365, envase: "Frasco de vidrio", registroSanitario: "J8877624N/NADVPL" },
    criterios: [
      {
        etapa: "En proceso",
        nombre: "Grados Brix",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Entre 62 y 68 °Bx",
        minimo: 62,
        maximo: 68,
        unidad: "°Bx"
      },
      {
        etapa: "Producto terminado",
        nombre: "Peso neto",
        tipoEvaluacion: "Cuantitativo",
        condicion: "Peso neto entre 298 g y 306 g",
        minimo: 298,
        maximo: 306,
        unidad: "g"
      },
      {
        etapa: "Producto terminado",
        nombre: "Sellado de tapa",
        tipoEvaluacion: "Cualitativo",
        condicion: "Tapa sellada al vacío, sin fugas"
      }
    ],
    totalReclamos: NumberInt(2),
    ultimosReclamos: [
      {
        reclamoId: "R-0025",
        fecha: ISODate("2026-11-27T00:00:00Z"),
        motivo: "Medidas incorrectas",
        estado: "En atención"
      },
      {
        reclamoId: "R-0022",
        fecha: ISODate("2026-11-16T00:00:00Z"),
        motivo: "Cantidad incompleta",
        estado: "Abierto"
      }
    ],
    version: NumberInt(1),
    actualizado: ISODate("2026-11-20T10:00:00Z")
  }
]);

// ---------- Carga de reclamosCliente: 25 documentos ----------
db.reclamosCliente.insertMany([
  {
    _id: "R-0001",
    fechaReclamo: ISODate("2026-08-22T00:00:00Z"),
    motivo: "Medidas incorrectas",
    detalle: "Las unidades no corresponden a la especificación",
    estado: "Cerrado",
    cliente: { tipoDocumento: "CE", numeroDocumento: "001234567", nombre: "Valentina Ortiz Pérez" },
    empresaRuc: "20609876542",
    despacho: { codigo: "D-2608-004", fecha: ISODate("2026-08-17T00:00:00Z"), cantidad: NumberInt(700) },
    lote: { codigo: "L-POL06-2608-01", productoCodigo: "POL-ALG-M", producto: "Polo algodón talla M" },
    seguimiento: [
      {
        fecha: ISODate("2026-08-22T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-08-23T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-08-27T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0001-1.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0002",
    fechaReclamo: ISODate("2026-08-20T00:00:00Z"),
    motivo: "Medidas incorrectas",
    detalle: "Las unidades no corresponden a la especificación",
    estado: "Cerrado",
    cliente: { tipoDocumento: "DNI", numeroDocumento: "43456789", nombre: "José Luis Cárdenas" },
    empresaRuc: "20554433221",
    despacho: { codigo: "D-2608-005", fecha: ISODate("2026-08-15T00:00:00Z"), cantidad: NumberInt(650) },
    lote: { codigo: "L-CON09-2608-01", productoCodigo: "CON-DUR-820", producto: "Durazno en almíbar 820 g" },
    seguimiento: [
      {
        fecha: ISODate("2026-08-20T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-08-21T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-08-25T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0002-1.jpg" },
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0002-2.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0003",
    fechaReclamo: ISODate("2026-08-27T00:00:00Z"),
    motivo: "Cantidad incompleta",
    detalle: "Llegaron menos unidades que las indicadas en la guía",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20578901237", nombre: "Minimarket La Canasta E.I.R.L." },
    empresaRuc: "20554433221",
    despacho: { codigo: "D-2608-006", fecha: ISODate("2026-08-21T00:00:00Z"), cantidad: NumberInt(500) },
    lote: { codigo: "L-CON09-2608-01", productoCodigo: "CON-DUR-820", producto: "Durazno en almíbar 820 g" },
    seguimiento: [
      {
        fecha: ISODate("2026-08-27T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-08-28T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-09-01T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0004",
    fechaReclamo: ISODate("2026-08-29T00:00:00Z"),
    motivo: "Medidas incorrectas",
    detalle: "Las unidades no corresponden a la especificación",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20512345671", nombre: "Distribuidora Lima Norte S.A.C." },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2608-010", fecha: ISODate("2026-08-24T00:00:00Z"), cantidad: NumberInt(1850) },
    lote: { codigo: "L-BOT04-2608-01", productoCodigo: "BOT-2500", producto: "Botella PET 2.5 L" },
    seguimiento: [
      {
        fecha: ISODate("2026-08-29T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-08-30T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-09-03T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0004-1.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0005",
    fechaReclamo: ISODate("2026-09-01T00:00:00Z"),
    motivo: "Producto defectuoso",
    detalle: "Se encontraron unidades con defectos visibles",
    estado: "Cerrado",
    cliente: { tipoDocumento: "DNI", numeroDocumento: "42345678", nombre: "María Fernández Ruiz" },
    empresaRuc: "20609876542",
    despacho: { codigo: "D-2608-011", fecha: ISODate("2026-08-26T00:00:00Z"), cantidad: NumberInt(700) },
    lote: { codigo: "L-POL07-2608-01", productoCodigo: "POL-ALG-L", producto: "Polo algodón talla L" },
    seguimiento: [
      {
        fecha: ISODate("2026-09-01T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-09-02T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-09-06T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0005-1.jpg" },
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0005-2.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0006",
    fechaReclamo: ISODate("2026-09-10T00:00:00Z"),
    motivo: "Cantidad incompleta",
    detalle: "Llegaron menos unidades que las indicadas en la guía",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20523456782", nombre: "Bebidas del Sur S.A." },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2609-013", fecha: ISODate("2026-09-06T00:00:00Z"), cantidad: NumberInt(2200) },
    lote: { codigo: "L-ENV01-2608-02", productoCodigo: "ENV-500", producto: "Envase PP 500 ml" },
    seguimiento: [
      {
        fecha: ISODate("2026-09-10T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-09-11T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-09-15T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0007",
    fechaReclamo: ISODate("2026-09-10T00:00:00Z"),
    motivo: "Medidas incorrectas",
    detalle: "Las unidades no corresponden a la especificación",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20534567893", nombre: "Envases y Más E.I.R.L." },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2609-014", fecha: ISODate("2026-09-08T00:00:00Z"), cantidad: NumberInt(1050) },
    lote: { codigo: "L-TAP05-2609-01", productoCodigo: "TAP-28", producto: "Tapa rosca 28 mm" },
    seguimiento: [
      {
        fecha: ISODate("2026-09-10T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-09-11T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-09-15T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0007-1.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0008",
    fechaReclamo: ISODate("2026-09-10T00:00:00Z"),
    motivo: "Producto defectuoso",
    detalle: "Se encontraron unidades con defectos visibles",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20512345671", nombre: "Distribuidora Lima Norte S.A.C." },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2609-015", fecha: ISODate("2026-09-09T00:00:00Z"), cantidad: NumberInt(1400) },
    lote: { codigo: "L-TAP05-2609-01", productoCodigo: "TAP-28", producto: "Tapa rosca 28 mm" },
    seguimiento: [
      {
        fecha: ISODate("2026-09-10T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-09-11T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-09-15T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0008-1.jpg" },
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0008-2.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0009",
    fechaReclamo: ISODate("2026-09-13T00:00:00Z"),
    motivo: "Medidas incorrectas",
    detalle: "Las unidades no corresponden a la especificación",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20556789015", nombre: "Uniformes Corporativos S.A.C." },
    empresaRuc: "20609876542",
    despacho: { codigo: "D-2609-016", fecha: ISODate("2026-09-08T00:00:00Z"), cantidad: NumberInt(450) },
    lote: { codigo: "L-POL06-2609-01", productoCodigo: "POL-ALG-M", producto: "Polo algodón talla M" },
    seguimiento: [
      {
        fecha: ISODate("2026-09-13T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-09-14T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-09-18T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0010",
    fechaReclamo: ISODate("2026-09-13T00:00:00Z"),
    motivo: "Producto defectuoso",
    detalle: "Se encontraron unidades con defectos visibles",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20589012348", nombre: "Distribuidora Andina de Alimentos S.A.C." },
    empresaRuc: "20554433221",
    despacho: { codigo: "D-2609-019", fecha: ISODate("2026-09-11T00:00:00Z"), cantidad: NumberInt(1100) },
    lote: { codigo: "L-JUG10-2609-01", productoCodigo: "JUG-NAR-1L", producto: "Néctar de naranja 1 L" },
    seguimiento: [
      {
        fecha: ISODate("2026-09-13T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-09-14T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-09-18T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0010-1.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0011",
    fechaReclamo: ISODate("2026-09-17T00:00:00Z"),
    motivo: "Medidas incorrectas",
    detalle: "Las unidades no corresponden a la especificación",
    estado: "Cerrado",
    cliente: { tipoDocumento: "DNI", numeroDocumento: "42345678", nombre: "María Fernández Ruiz" },
    empresaRuc: "20609876542",
    despacho: { codigo: "D-2609-022", fecha: ISODate("2026-09-16T00:00:00Z"), cantidad: NumberInt(300) },
    lote: { codigo: "L-POL07-2609-01", productoCodigo: "POL-ALG-L", producto: "Polo algodón talla L" },
    seguimiento: [
      {
        fecha: ISODate("2026-09-17T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-09-18T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-09-22T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0011-1.jpg" },
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0011-2.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0012",
    fechaReclamo: ISODate("2026-09-28T00:00:00Z"),
    motivo: "Producto defectuoso",
    detalle: "Se encontraron unidades con defectos visibles",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20545678904", nombre: "Moda Perú S.A.C." },
    empresaRuc: "20609876542",
    despacho: { codigo: "D-2609-023", fecha: ISODate("2026-09-22T00:00:00Z"), cantidad: NumberInt(300) },
    lote: { codigo: "L-CAM08-2609-01", productoCodigo: "CAM-OXF-M", producto: "Camisa oxford talla M" },
    seguimiento: [
      {
        fecha: ISODate("2026-09-28T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-09-29T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-10-03T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0013",
    fechaReclamo: ISODate("2026-10-01T00:00:00Z"),
    motivo: "Medidas incorrectas",
    detalle: "Las unidades no corresponden a la especificación",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20545678904", nombre: "Moda Perú S.A.C." },
    empresaRuc: "20609876542",
    despacho: { codigo: "D-2609-024", fecha: ISODate("2026-09-25T00:00:00Z"), cantidad: NumberInt(300) },
    lote: { codigo: "L-CAM08-2609-01", productoCodigo: "CAM-OXF-M", producto: "Camisa oxford talla M" },
    seguimiento: [
      {
        fecha: ISODate("2026-10-01T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-10-02T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-10-06T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0013-1.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0014",
    fechaReclamo: ISODate("2026-10-04T00:00:00Z"),
    motivo: "Empaque dañado",
    detalle: "El embalaje llegó roto o húmedo",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20523456782", nombre: "Bebidas del Sur S.A." },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2609-026", fecha: ISODate("2026-09-28T00:00:00Z"), cantidad: NumberInt(2150) },
    lote: { codigo: "L-ENV01-2609-01", productoCodigo: "ENV-500", producto: "Envase PP 500 ml" },
    seguimiento: [
      {
        fecha: ISODate("2026-10-04T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-10-05T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-10-09T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0014-1.jpg" },
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0014-2.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0015",
    fechaReclamo: ISODate("2026-09-30T00:00:00Z"),
    motivo: "Medidas incorrectas",
    detalle: "Las unidades no corresponden a la especificación",
    estado: "Cerrado",
    cliente: { tipoDocumento: "DNI", numeroDocumento: "41234567", nombre: "Carlos Ramírez Soto" },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2609-027", fecha: ISODate("2026-09-28T00:00:00Z"), cantidad: NumberInt(3300) },
    lote: { codigo: "L-BOT03-2609-01", productoCodigo: "BOT-625", producto: "Botella PET 625 ml" },
    seguimiento: [
      {
        fecha: ISODate("2026-09-30T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-10-01T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-10-05T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0016",
    fechaReclamo: ISODate("2026-10-03T00:00:00Z"),
    motivo: "Medidas incorrectas",
    detalle: "Las unidades no corresponden a la especificación",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20534567893", nombre: "Envases y Más E.I.R.L." },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2609-028", fecha: ISODate("2026-09-30T00:00:00Z"), cantidad: NumberInt(3300) },
    lote: { codigo: "L-BOT03-2609-01", productoCodigo: "BOT-625", producto: "Botella PET 625 ml" },
    seguimiento: [
      {
        fecha: ISODate("2026-10-03T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-10-04T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-10-08T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0016-1.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0017",
    fechaReclamo: ISODate("2026-10-15T00:00:00Z"),
    motivo: "Producto defectuoso",
    detalle: "Se encontraron unidades con defectos visibles",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20534567893", nombre: "Envases y Más E.I.R.L." },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2610-036", fecha: ISODate("2026-10-09T00:00:00Z"), cantidad: NumberInt(3500) },
    lote: { codigo: "L-BOT04-2610-01", productoCodigo: "BOT-2500", producto: "Botella PET 2.5 L" },
    seguimiento: [
      {
        fecha: ISODate("2026-10-15T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-10-16T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-10-20T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0017-1.jpg" },
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0017-2.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0018",
    fechaReclamo: ISODate("2026-10-21T00:00:00Z"),
    motivo: "Empaque dañado",
    detalle: "El embalaje llegó roto o húmedo",
    estado: "Cerrado",
    cliente: { tipoDocumento: "DNI", numeroDocumento: "41234567", nombre: "Carlos Ramírez Soto" },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2610-040", fecha: ISODate("2026-10-17T00:00:00Z"), cantidad: NumberInt(1350) },
    lote: { codigo: "L-ENV01-2610-01", productoCodigo: "ENV-500", producto: "Envase PP 500 ml" },
    seguimiento: [
      {
        fecha: ISODate("2026-10-21T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-10-22T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-10-26T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0019",
    fechaReclamo: ISODate("2026-10-24T00:00:00Z"),
    motivo: "Producto defectuoso",
    detalle: "Se encontraron unidades con defectos visibles",
    estado: "Cerrado",
    cliente: { tipoDocumento: "DNI", numeroDocumento: "41234567", nombre: "Carlos Ramírez Soto" },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2610-042", fecha: ISODate("2026-10-23T00:00:00Z"), cantidad: NumberInt(2400) },
    lote: { codigo: "L-BOT03-2610-01", productoCodigo: "BOT-625", producto: "Botella PET 625 ml" },
    seguimiento: [
      {
        fecha: ISODate("2026-10-24T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-10-25T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-10-29T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0019-1.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0020",
    fechaReclamo: ISODate("2026-11-10T00:00:00Z"),
    motivo: "Medidas incorrectas",
    detalle: "Las unidades no corresponden a la especificación",
    estado: "Cerrado",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20534567893", nombre: "Envases y Más E.I.R.L." },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2611-050", fecha: ISODate("2026-11-04T00:00:00Z"), cantidad: NumberInt(3200) },
    lote: { codigo: "L-BOT04-2610-02", productoCodigo: "BOT-2500", producto: "Botella PET 2.5 L" },
    seguimiento: [
      {
        fecha: ISODate("2026-11-10T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-11-11T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-11-15T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0020-1.jpg" },
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0020-2.jpg" }
    ],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0021",
    fechaReclamo: ISODate("2026-11-12T00:00:00Z"),
    motivo: "Cantidad incompleta",
    detalle: "Llegaron menos unidades que las indicadas en la guía",
    estado: "Cerrado",
    cliente: { tipoDocumento: "DNI", numeroDocumento: "41234567", nombre: "Carlos Ramírez Soto" },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2611-051", fecha: ISODate("2026-11-08T00:00:00Z"), cantidad: NumberInt(3200) },
    lote: { codigo: "L-BOT04-2610-02", productoCodigo: "BOT-2500", producto: "Botella PET 2.5 L" },
    seguimiento: [
      {
        fecha: ISODate("2026-11-12T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-11-13T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      },
      {
        fecha: ISODate("2026-11-17T16:00:00Z"),
        estado: "Cerrado",
        comentario: "Se repuso la mercadería y se registró una acción correctiva",
        usuario: "calidad"
      }
    ],
    evidencias: [],
    respuesta: "Se repuso la mercadería y se registró una acción correctiva"
  },
  {
    _id: "R-0022",
    fechaReclamo: ISODate("2026-11-16T00:00:00Z"),
    motivo: "Cantidad incompleta",
    detalle: "Llegaron menos unidades que las indicadas en la guía",
    estado: "Abierto",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20567890126", nombre: "Supermercados del Norte S.A." },
    empresaRuc: "20554433221",
    despacho: { codigo: "D-2611-054", fecha: ISODate("2026-11-12T00:00:00Z"), cantidad: NumberInt(600) },
    lote: { codigo: "L-MER11-2611-01", productoCodigo: "MER-FRE-300", producto: "Mermelada de fresa 300 g" },
    seguimiento: [
      {
        fecha: ISODate("2026-11-16T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0022-1.jpg" }
    ]
  },
  {
    _id: "R-0023",
    fechaReclamo: ISODate("2026-11-18T00:00:00Z"),
    motivo: "Producto defectuoso",
    detalle: "Se encontraron unidades con defectos visibles",
    estado: "Abierto",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20589012348", nombre: "Distribuidora Andina de Alimentos S.A.C." },
    empresaRuc: "20554433221",
    despacho: { codigo: "D-2611-059", fecha: ISODate("2026-11-16T00:00:00Z"), cantidad: NumberInt(800) },
    lote: { codigo: "L-JUG10-2611-01", productoCodigo: "JUG-NAR-1L", producto: "Néctar de naranja 1 L" },
    seguimiento: [
      {
        fecha: ISODate("2026-11-18T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0023-1.jpg" },
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0023-2.jpg" }
    ]
  },
  {
    _id: "R-0024",
    fechaReclamo: ISODate("2026-11-22T00:00:00Z"),
    motivo: "Producto defectuoso",
    detalle: "Se encontraron unidades con defectos visibles",
    estado: "En atención",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20534567893", nombre: "Envases y Más E.I.R.L." },
    empresaRuc: "20601234561",
    despacho: { codigo: "D-2611-060", fecha: ISODate("2026-11-19T00:00:00Z"), cantidad: NumberInt(1900) },
    lote: { codigo: "L-ENV02-2611-01", productoCodigo: "ENV-1000", producto: "Envase PP 1000 ml" },
    seguimiento: [
      {
        fecha: ISODate("2026-11-22T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-11-23T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      }
    ],
    evidencias: []
  },
  {
    _id: "R-0025",
    fechaReclamo: ISODate("2026-11-27T00:00:00Z"),
    motivo: "Medidas incorrectas",
    detalle: "Las unidades no corresponden a la especificación",
    estado: "En atención",
    cliente: { tipoDocumento: "RUC", numeroDocumento: "20589012348", nombre: "Distribuidora Andina de Alimentos S.A.C." },
    empresaRuc: "20554433221",
    despacho: { codigo: "D-2611-063", fecha: ISODate("2026-11-21T00:00:00Z"), cantidad: NumberInt(950) },
    lote: { codigo: "L-MER11-2611-02", productoCodigo: "MER-FRE-300", producto: "Mermelada de fresa 300 g" },
    seguimiento: [
      {
        fecha: ISODate("2026-11-27T09:00:00Z"),
        estado: "Abierto",
        comentario: "Reclamo registrado por el cliente",
        usuario: "cliente"
      },
      {
        fecha: ISODate("2026-11-28T10:00:00Z"),
        estado: "En atención",
        comentario: "Se solicitó evidencia fotográfica y se revisó el historial del lote",
        usuario: "calidad"
      }
    ],
    evidencias: [
      { tipo: "foto", url: "https://qualicheck.pe/evidencias/R-0025-1.jpg" }
    ]
  }
]);

// ---------- Verificación ----------
printjson({ historialLotes: db.historialLotes.countDocuments(), fichasProducto: db.fichasProducto.countDocuments(), reclamosCliente: db.reclamosCliente.countDocuments() });

// Prueba de la validación: este documento debe ser rechazado (estado no permitido y muestra 0)
try {
  db.historialLotes.insertOne({ _id: 'L-ENV01-2612-01', idLote: NumberInt(999), empresa: { ruc: '20601234561', razonSocial: 'Plásticos Andinos S.A.C.' },
    producto: { codigo: 'ENV-500', nombre: 'Envase PP 500 ml', categoria: 'Envases' }, linea: { nombre: 'Inyección de envases 1', planta: 'Planta Callao' },
    fechaFabricacion: ISODate('2026-12-01T00:00:00Z'), cantidadUnidades: NumberInt(5000), estado: 'Liberado', inspecciones: [],
    resumen: { inspecciones: NumberInt(0), unidadesInspeccionadas: NumberInt(0), unidadesDefectuosas: NumberInt(0), tasaDefectos: 0 } });
} catch (e) { print('Documento rechazado por la validación: ' + e.message); }
