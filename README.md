# Taskly

Taskly es una aplicación web para crear, organizar y consultar tareas desde el navegador. Permite asignar categorías y prioridades, establecer fechas de vencimiento y guardar el estado de las tareas mediante `localStorage`.

![Vista previa de Taskly](docs/screenshot.png)

## Características

- Crear tareas con título y descripción.
- Clasificar tareas por categoría: Personal, Trabajo, Estudios u Otro.
- Asignar prioridad alta, media o baja.
- Definir una fecha de vencimiento.
- Marcar tareas como completadas o pendientes.
- Buscar por título, descripción o categoría.
- Filtrar tareas por estado.
- Identificar visualmente las tareas vencidas.
- Mantener las tareas entre sesiones con almacenamiento local.

## Tecnologías

- HTML5
- CSS3
- JavaScript
- `localStorage`
- Live Server

## Requisitos

- Node.js
- npm

## Instalación

1. Accede al directorio del proyecto:

   ```bash
   cd Javascript
   ```

2. Instala las dependencias:

   ```bash
   npm install
   ```

## Uso

Inicia la aplicación con Live Server:

```bash
npm run dev
```

El servidor abrirá la aplicación en el navegador. Desde la interfaz puedes:

1. Completar el formulario de **Nueva tarea**.
2. Presionar **Agregar tarea**.
3. Consultar las tareas desde **Tu lista**.
4. Buscar o filtrar las tareas según tus necesidades.
5. Usar el control circular para cambiar el estado de una tarea.
6. Pulsar **Eliminar** para retirarla.

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Ejecuta la aplicación en Live Server desde `src/`. |

## Estructura del proyecto

```text
Javascript/
├── docs/
│   └── screenshot.png
├── src/
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── package.json
└── README.md
```

## Persistencia de datos

Las tareas se almacenan en el navegador bajo la clave `tasks` de `localStorage`. Los datos permanecen disponibles al recargar la página, pero no se sincronizan entre navegadores o dispositivos.
