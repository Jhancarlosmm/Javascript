const STORAGE_KEY = 'tasks';

const form = document.getElementById('formTask');
const titleInput = document.getElementById('title');
const descriptionInput = document.getElementById('description');
const categoryInput = document.getElementById('category');
const priorityInput = document.getElementById('priority');
const dueDateInput = document.getElementById('dueDate');
const searchInput = document.getElementById('searchTasks');
const statusFilter = document.getElementById('statusFilter');
const tasksView = document.getElementById('tasks');
const taskCount = document.getElementById('taskCount');
const liveRegion = document.getElementById('liveRegion');

function getStoredTasks() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(stored) ? stored.map(normalizeTask) : [];
  } catch (error) {
    localStorage.removeItem(STORAGE_KEY);
    announce('No se pudieron leer las tareas guardadas.');
    return [];
  }
}

function normalizeTask(task, index) {
  const legacyId = `task-${index}-${String(task.title || '').split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)}`;
  return {
    id: task.id || legacyId,
    title: String(task.title || '').trim(),
    description: String(task.description || '').trim(),
    category: task.category || 'Personal',
    priority: ['alta', 'media', 'baja'].includes(task.priority) ? task.priority : 'media',
    dueDate: task.dueDate || '',
    completed: Boolean(task.completed)
  };
}

function saveStoredTasks(tasks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    announce('No fue posible guardar la tarea.');
  }
}

function saveTask(event) {
  event.preventDefault();

  const title = titleInput.value.trim();
  const description = descriptionInput.value.trim();

  if (!title) {
    titleInput.setCustomValidity('Escribe un título para la tarea.');
    titleInput.reportValidity();
    titleInput.focus();
    return;
  }

  titleInput.setCustomValidity('');

  const tasks = getStoredTasks();
  tasks.unshift({
    id: `task-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title,
    description,
    category: categoryInput.value,
    priority: priorityInput.value,
    dueDate: dueDateInput.value,
    completed: false
  });

  saveStoredTasks(tasks);
  form.reset();
  priorityInput.value = 'media';
  categoryInput.value = 'Personal';
  statusFilter.value = 'todas';
  announce(`Se agregó la tarea ${title}.`);
  getTasks();
  titleInput.focus();
}

function toggleTask(id) {
  const tasks = getStoredTasks();
  const task = tasks.find(item => item.id === id);

  if (!task) return;

  task.completed = !task.completed;
  saveStoredTasks(tasks);
  announce(task.completed ? `Se completó ${task.title}.` : `Se volvió a abrir ${task.title}.`);
  getTasks();
}

function deleteTask(id) {
  const tasks = getStoredTasks();
  const task = tasks.find(item => item.id === id);
  if (!task) return;

  if (!window.confirm(`¿Eliminar la tarea "${task.title}"?`)) return;

  saveStoredTasks(tasks.filter(item => item.id !== id));
  announce(`Se eliminó la tarea ${task.title}.`);
  getTasks();
}

function getFilteredTasks(tasks) {
  const query = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value;

  return tasks.filter(task => {
    const matchesStatus =
      status === 'todas' ||
      (status === 'completadas' && task.completed) ||
      (status === 'pendientes' && !task.completed);
    const searchable = `${task.title} ${task.description} ${task.category}`.toLowerCase();
    return matchesStatus && (!query || searchable.includes(query));
  });
}

function formatDueDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function isOverdue(task) {
  if (!task.dueDate || task.completed) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(`${task.dueDate}T00:00:00`) < today;
}

function createTaskCard(task) {
  const card = document.createElement('article');
  card.className = `card mb-3${task.completed ? ' is-completed' : ''}`;

  const body = document.createElement('div');
  body.className = 'card-body';

  const completion = document.createElement('button');
  completion.type = 'button';
  completion.className = 'completion-toggle';
  completion.setAttribute('aria-label', task.completed
    ? `Marcar ${task.title} como pendiente`
    : `Marcar ${task.title} como completada`);
  completion.setAttribute('aria-pressed', String(task.completed));
  completion.innerHTML = `
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 10l3 3 7-7"></path>
    </svg>`;
  completion.addEventListener('click', () => toggleTask(task.id));

  const content = document.createElement('div');
  content.className = 'task-content';

  const title = document.createElement('h3');
  title.textContent = task.title;
  content.appendChild(title);

  const description = document.createElement('p');
  description.className = 'task-description';
  description.textContent = task.description;
  if (!task.description) description.setAttribute('aria-hidden', 'true');
  content.appendChild(description);

  const meta = document.createElement('div');
  meta.className = 'task-meta';

  const category = document.createElement('span');
  category.className = 'category-badge';
  category.textContent = task.category;
  meta.appendChild(category);

  const priority = document.createElement('span');
  priority.className = `priority-badge priority-${task.priority}`;
  priority.textContent = `Prioridad ${task.priority}`;
  meta.appendChild(priority);

  if (task.dueDate) {
    const dueDate = document.createElement('span');
    dueDate.className = `due-badge${isOverdue(task) ? ' is-overdue' : ''}`;
    dueDate.textContent = isOverdue(task) ? `Vencida · ${formatDueDate(task.dueDate)}` : `Vence · ${formatDueDate(task.dueDate)}`;
    meta.appendChild(dueDate);
  }

  content.appendChild(meta);

  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'delete-task';
  deleteButton.textContent = 'Eliminar';
  deleteButton.setAttribute('aria-label', `Eliminar ${task.title}`);
  deleteButton.addEventListener('click', () => deleteTask(task.id));

  body.append(completion, content, deleteButton);
  card.appendChild(body);
  return card;
}

function getTasks() {
  const tasks = getStoredTasks();
  const filtered = getFilteredTasks(tasks);

  tasksView.replaceChildren();

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';

    const hasFilters = searchInput.value.trim() || statusFilter.value !== 'todas';
    empty.textContent = hasFilters
      ? 'No hay tareas que coincidan con tu búsqueda.'
      : 'No tienes tareas pendientes';
    tasksView.appendChild(empty);
  } else {
    filtered.forEach(task => tasksView.appendChild(createTaskCard(task)));
  }

  const pending = tasks.filter(task => !task.completed).length;
  const completed = tasks.filter(task => task.completed).length;
  taskCount.textContent = `${pending} pendiente${pending === 1 ? '' : 's'} · ${completed} completada${completed === 1 ? '' : 's'}`;
}

function announce(message) {
  liveRegion.textContent = '';
  window.requestAnimationFrame(() => {
    liveRegion.textContent = message;
  });
}

titleInput.addEventListener('input', () => titleInput.setCustomValidity(''));
form.addEventListener('submit', saveTask);
searchInput.addEventListener('input', getTasks);
statusFilter.addEventListener('change', getTasks);

getTasks();
