# QualiCheck — Base de datos para el control de calidad de productos fabricados

Proyecto del curso **1ASI0787 Base de datos** (UPC, periodo 2026-20, NRC 7923) — startup **QualiSoft**.

## Integrantes
- Diaz Valle, Mathias Alejandro
- Mendoza Herbas, Brayan Anderson
- Lule Gil, Darwin
- Medina Ccaico, Diego Sadam
- Salcedo Meza, Cristofer Juan
- Leon Guerrero, Luciano Zabdiel
- Bellido Tenorio, Deyvis Andre
- Flores Porlles, Marco Rodolfo

## Contenido
| Carpeta | Descripción |
|---|---|
| `sql/` | Base relacional en SQL Server: creación (01), carga de datos (02) y consultas, funciones, procedimientos y triggers (03). |
| `mongo/` | Base no relacional en MongoDB: creación y carga con validación `$jsonSchema` (04), consultas (05) y esquemas JSON. |
| `diagramas/` | Diagramas ER lógico y físico (`.erd` para ERD Editor), diagrama de documentos (Hackolade) e imágenes. |
| `informe/` | Informe del Trabajo Final (TF1). |

## Cómo ejecutar
**SQL Server (SSMS):** ejecutar en orden `sql/01_creacion.sql`, `sql/02_carga.sql` y `sql/03_consultas.sql`.

**MongoDB (mongosh, conectado a Atlas o a un servidor local):**
```
load("mongo/04_mongo_creacion_carga.js")
load("mongo/05_mongo_consultas.js")
```

## Modelo
- Relacional: 19 tablas y 18 relaciones, sin bucles, en tercera forma normal.
- No relacional: colecciones `historialLotes`, `fichasProducto` y `reclamosCliente`.
