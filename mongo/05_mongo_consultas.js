/* =====================================================================
   QualiCheck - 05_mongo_consultas.js  (ejecutar en mongosh después de 04)
   Consultas de la base no relacional: dos (2) por integrante.
   Fecha de corte de los datos de prueba: 28/11/2026.
   ===================================================================== */
use('qualicheck_nosql');


/* =====================================================================
   DIAZ VALLE, MATHIAS ALEJANDRO
   ===================================================================== */

// M01. Lotes rechazados de Plásticos Andinos ordenados por tasa de defectos
// Propósito: Permite al gerente ver rápidamente qué lotes rechazados tuvieron la mayor proporción de unidades defectuosas.
db.historialLotes.find(
  { estado: "Rechazado", "empresa.ruc": "20601234561" },
  { "producto.nombre": 1, fechaFabricacion: 1, "resumen.tasaDefectos": 1, _id: 1 }
).sort({ "resumen.tasaDefectos": -1 });

// M02. Tasa promedio de defectos y lotes rechazados por producto
// Propósito: Resume el desempeño de calidad de cada producto usando el patrón calculado (campo resumen) sin recorrer las inspecciones.
db.historialLotes.aggregate([
  { "$match": { estado: { "$ne": "Pendiente" } } },
  {
    "$group": {
      _id: "$producto.nombre",
      lotes: { "$sum": 1 },
      tasaPromedio: { "$avg": "$resumen.tasaDefectos" },
      rechazados: {
        "$sum": {
          "$cond": [
            { "$eq": ["$estado", "Rechazado"] },
            1,
            0
          ]
        }
      }
    }
  },
  { "$sort": { tasaPromedio: -1 } }
]);

/* =====================================================================
   MENDOZA HERBAS, BRAYAN ANDERSON
   ===================================================================== */

// M03. Lotes y unidades producidas por planta y estado
// Propósito: Muestra la carga de producción de cada planta y cuántos lotes quedaron aprobados, rechazados o pendientes.
db.historialLotes.aggregate([
  {
    "$group": {
      _id: { planta: "$linea.planta", estado: "$estado" },
      lotes: { "$sum": 1 },
      unidades: { "$sum": "$cantidadUnidades" }
    }
  },
  { "$sort": { "_id.planta": 1, lotes: -1 } }
]);

// M04. Prendas con colores disponibles en su ficha técnica
// Propósito: Aprovecha el esquema flexible: solo las fichas de prendas tienen talla y colores dentro de especificaciones.
db.fichasProducto.find(
  { categoria: "Prendas", "especificaciones.colores": { "$exists": true } },
  { nombre: 1, "especificaciones.talla": 1, "especificaciones.colores": 1, _id: 1 }
);

/* =====================================================================
   LULE GIL, DARWIN
   ===================================================================== */

// M05. Historial de inspecciones de un lote (RF15)
// Propósito: Devuelve en una sola lectura todas las inspecciones de un lote con sus resultados, gracias al patrón embebido.
db.historialLotes.find(
  { _id: "L-BOT03-2608-01" },
  { estado: 1, "inspecciones.etapa": 1, "inspecciones.resultado": 1, "inspecciones.resultados": 1, _id: 1 }
);

// M06. Los cinco criterios más incumplidos
// Propósito: Identifica qué parámetros de calidad fallan con mayor frecuencia para ajustar el proceso productivo.
db.historialLotes.aggregate([
  { "$unwind": "$inspecciones" },
  { "$unwind": "$inspecciones.resultados" },
  { "$match": { "inspecciones.resultados.cumple": false } },
  {
    "$group": {
      _id: { producto: "$producto.nombre", criterio: "$inspecciones.resultados.criterio" },
      incumplimientos: { "$sum": 1 }
    }
  },
  { "$sort": { incumplimientos: -1, "_id.producto": 1 } },
  { "$limit": 5 }
]);

/* =====================================================================
   MEDINA CCAICO, DIEGO SADAM
   ===================================================================== */

// M07. Unidades afectadas por tipo y severidad de defecto
// Propósito: Cuantifica qué defectos generan más unidades afectadas para priorizar acciones correctivas.
db.historialLotes.aggregate([
  { "$unwind": "$inspecciones" },
  { "$unwind": "$inspecciones.defectos" },
  {
    "$group": {
      _id: { tipo: "$inspecciones.defectos.tipo", severidad: "$inspecciones.defectos.severidad" },
      veces: { "$sum": 1 },
      unidadesAfectadas: { "$sum": "$inspecciones.defectos.cantidadAfectada" }
    }
  },
  { "$sort": { unidadesAfectadas: -1 } }
]);

// M08. Inspectores con más inspecciones y hallazgos
// Propósito: Mide la carga de trabajo de los operarios y cuántas de sus inspecciones tuvieron hallazgos.
db.historialLotes.aggregate([
  { "$unwind": "$inspecciones" },
  {
    "$group": {
      _id: "$inspecciones.inspector",
      inspecciones: { "$sum": 1 },
      conHallazgos: {
        "$sum": {
          "$cond": [
            { "$ne": ["$inspecciones.resultado", "Conforme"] },
            1,
            0
          ]
        }
      }
    }
  },
  { "$sort": { inspecciones: -1 } },
  { "$limit": 5 }
]);

/* =====================================================================
   SALCEDO MEZA, CRISTOFER JUAN
   ===================================================================== */

// M09. Registrar la decisión del supervisor sobre un lote pendiente (RF13)
// Propósito: Actualiza el estado del lote y agrega la decisión solo si el lote sigue pendiente, evitando decisiones duplicadas.
db.historialLotes.updateOne(
  { _id: "L-ENV02-2611-03", estado: "Pendiente" },
  {
    "$set": {
      estado: "Rechazado",
      decision: { supervisor: "Carlos Mendoza Ríos", fecha: ISODate("2026-11-28T00:00:00Z") }
    }
  }
);
db.historialLotes.find(
  { _id: "L-ENV02-2611-03" },
  { estado: 1, decision: 1, _id: 1 }
);

// M10. Agregar un evento de seguimiento a un reclamo abierto
// Propósito: Con $push se añade el nuevo evento al arreglo embebido de seguimiento y se actualiza el estado del reclamo en una sola operación.
db.reclamosCliente.updateOne(
  { _id: "R-0022", estado: "Abierto" },
  {
    "$set": { estado: "En atención" },
    "$push": {
      seguimiento: {
        fecha: ISODate("2026-11-28T00:00:00Z"),
        estado: "En atención",
        comentario: "Se revisó el historial del lote y se programó la reposición",
        usuario: "calidad"
      }
    }
  }
);
db.reclamosCliente.find(
  { _id: "R-0022" },
  { estado: 1, seguimiento: 1, _id: 1 }
);

/* =====================================================================
   LEON GUERRERO, LUCIANO ZABDIEL
   ===================================================================== */

// M11. Lotes con alguna medición de «Espesor de pared» fuera de especificación
// Propósito: Usa $elemMatch sobre el arreglo embebido de resultados para encontrar lotes con un criterio específico incumplido.
db.historialLotes.find(
  { "inspecciones.resultados": { "$elemMatch": { criterio: "Espesor de pared", cumple: false } } },
  { "producto.nombre": 1, estado: 1, fechaFabricacion: 1, _id: 1 }
).sort({ fechaFabricacion: 1 });

// M12. Reclamos con la tasa de defectos del lote de origen ($lookup)
// Propósito: Relaciona cada reclamo con el historial de su lote para comprobar si el lote ya mostraba defectos en planta.
db.reclamosCliente.aggregate([
  { "$lookup": { from: "historialLotes", localField: "lote.codigo", foreignField: "_id", as: "historial" } },
  {
    "$project": {
      motivo: 1,
      estado: 1,
      lote: "$lote.codigo",
      cliente: "$cliente.nombre",
      tasaDefectosLote: { "$arrayElemAt": ["$historial.resumen.tasaDefectos", 0] }
    }
  },
  { "$sort": { tasaDefectosLote: -1 } },
  { "$limit": 8 }
]);

/* =====================================================================
   BELLIDO TENORIO, DEYVIS ANDRE
   ===================================================================== */

// M13. Acciones correctivas vencidas al 28/11/2026
// Propósito: Recorre los defectos embebidos y devuelve las acciones no cerradas cuya fecha límite ya pasó (RF14).
db.historialLotes.aggregate([
  { "$unwind": "$inspecciones" },
  { "$unwind": "$inspecciones.defectos" },
  {
    "$match": {
      "inspecciones.defectos.accionCorrectiva.estado": { "$in": ["Pendiente", "En proceso"] },
      "inspecciones.defectos.accionCorrectiva.fechaLimite": { "$lt": ISODate("2026-11-28T00:00:00Z") }
    }
  },
  {
    "$project": {
      _id: 0,
      lote: "$_id",
      defecto: "$inspecciones.defectos.tipo",
      accion: "$inspecciones.defectos.accionCorrectiva.descripcion",
      responsable: "$inspecciones.defectos.accionCorrectiva.responsable",
      fechaLimite: "$inspecciones.defectos.accionCorrectiva.fechaLimite"
    }
  },
  { "$sort": { fechaLimite: 1 } }
]);

// M14. Análisis del plan de ejecución: lotes de un producto por fecha
// Propósito: Con explain("executionStats") se comprueba que la consulta usa el índice compuesto {producto.codigo, fechaFabricacion} (IXSCAN) en lugar de recorrer toda la colección (COLLSCAN).
db.historialLotes.find(
  { "producto.codigo": "BOT-625" },
  { fechaFabricacion: 1, estado: 1, _id: 1 }
).sort({ fechaFabricacion: -1 }).explain('executionStats');

/* =====================================================================
   FLORES PORLLES, MARCO RODOLFO
   ===================================================================== */

// M15. Reclamos no cerrados por cliente y antigüedad máxima en días
// Propósito: Ayuda a priorizar la atención de los clientes con reclamos pendientes más antiguos (RF18).
db.reclamosCliente.aggregate([
  { "$match": { estado: { "$ne": "Cerrado" } } },
  {
    "$project": {
      cliente: "$cliente.nombre",
      dias: {
        "$divide": [
          { "$subtract": [ISODate("2026-11-28T00:00:00Z"), "$fechaReclamo"] },
          86400000
        ]
      }
    }
  },
  { "$group": { _id: "$cliente", reclamosAbiertos: { "$sum": 1 }, diasMaximo: { "$max": "$dias" } } },
  { "$sort": { diasMaximo: -1 } }
]);

// M16. Productos con más reclamos y sus dos reclamos más recientes (patrón de subconjunto)
// Propósito: Lee solo la ficha del producto: el subconjunto ultimosReclamos evita consultar la colección completa de reclamos.
db.fichasProducto.find(
  { totalReclamos: { "$gt": 0 } },
  { nombre: 1, totalReclamos: 1, _id: 1, ultimosReclamos: { "$slice": 2 } }
).sort({ totalReclamos: -1 });
