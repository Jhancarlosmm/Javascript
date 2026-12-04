const STORAGE_KEY = 'tasks';

const form = document.getElementById('formTask');
const titleInput = document.getElementById('title');
const descriptionInput = document.getElementById('description');
const categoryInput = document.getElementById('category');
const priorityInput = document.getElementById('priority');
const dueDateInput = document.getElementById('dueDate');
const dueTimeInput = document.getElementById('dueTime');
const searchInput = document.getElementById('searchTasks');
const statusFilter = document.getElementById('statusFilter');
const tasksView = document.getElementById('tasks');
const taskCount = document.getElementById('taskCount');
const liveRegion = document.getElementById('liveRegion');
const notificationPermissionButton = document.getElementById('notificationPermission');
const notificationStack = document.getElementById('notifications');
const alertSoundToggle = document.getElementById('alertSoundToggle');
const cancelEditButton = document.getElementById('cancelEdit');
const submitButtonLabel = form.querySelector('.submit-button span');
const panelEyebrow = document.querySelector('.panel-heading .eyebrow');
const panelTitle = document.querySelector('.panel-heading h1');
const panelDescription = document.querySelector('.panel-heading p');

const NOTIFICATION_GRACE_PERIOD = 5 * 60 * 1000;
let editingTaskId = null;
let alertAudioContext = null;
let alertSoundEnabled = false;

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
    dueTime: String(task.dueTime || ''),
    notificationSent: Boolean(task.notificationSent),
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

  if (dueTimeInput.value && !dueDateInput.value) {
    dueDateInput.setCustomValidity('Selecciona una fecha para programar el aviso.');
    dueDateInput.reportValidity();
    dueDateInput.focus();
    return;
  }

  titleInput.setCustomValidity('');
  dueDateInput.setCustomValidity('');

  const tasks = getStoredTasks();
  if (editingTaskId) {
    const task = tasks.find(item => item.id === editingTaskId);
    if (!task) {
      resetTaskForm();
      announce('No se encontró la tarea que intentas editar.');
      return;
    }

    const scheduleChanged = task.dueDate !== dueDateInput.value || task.dueTime !== dueTimeInput.value;
    task.title = title;
    task.description = description;
    task.category = categoryInput.value;
    task.priority = priorityInput.value;
    task.dueDate = dueDateInput.value;
    task.dueTime = dueTimeInput.value;
    if (scheduleChanged) task.notificationSent = false;

    saveStoredTasks(tasks);
    resetTaskForm();
    statusFilter.value = 'todas';
    announce(`Se actualizó la tarea ${title}.`);
    getTasks();
    checkDueTasks();
    titleInput.focus();
    return;
  }

  tasks.unshift({
    id: `task-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title,
    description,
    category: categoryInput.value,
    priority: priorityInput.value,
    dueDate: dueDateInput.value,
    dueTime: dueTimeInput.value,
    notificationSent: false,
    completed: false
  });

  saveStoredTasks(tasks);
  resetTaskForm();
  statusFilter.value = 'todas';
  announce(`Se agregó la tarea ${title}.`);
  getTasks();
  checkDueTasks();
  titleInput.focus();
}

function resetTaskForm() {
  editingTaskId = null;
  form.reset();
  priorityInput.value = 'media';
  categoryInput.value = 'Personal';
  form.classList.remove('is-editing');
  cancelEditButton.hidden = true;
  submitButtonLabel.textContent = 'Agregar tarea';
  panelEyebrow.textContent = 'Nueva tarea';
  panelTitle.textContent = 'Organiza tu día';
  panelDescription.textContent = 'Escribe una tarea y mantén claras tus prioridades.';
  titleInput.setCustomValidity('');
  dueDateInput.setCustomValidity('');
}

function editTask(id) {
  const task = getStoredTasks().find(item => item.id === id);
  if (!task) {
    announce('No se encontró la tarea que intentas editar.');
    return;
  }

  editingTaskId = task.id;
  titleInput.value = task.title;
  descriptionInput.value = task.description;
  categoryInput.value = task.category;
  priorityInput.value = task.priority;
  dueDateInput.value = task.dueDate;
  dueTimeInput.value = task.dueTime;
  form.classList.add('is-editing');
  cancelEditButton.hidden = false;
  submitButtonLabel.textContent = 'Guardar cambios';
  panelEyebrow.textContent = 'Editar tarea';
  panelTitle.textContent = 'Actualiza tu tarea';
  panelDescription.textContent = 'Modifica los detalles y guarda los cambios.';
  titleInput.focus();
  announce(`Editando la tarea ${task.title}.`);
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
  if (editingTaskId === id) resetTaskForm();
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
    const searchable = `${task.title} ${task.description} ${task.category} ${task.dueTime}`.toLowerCase();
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
  const dueDate = new Date(`${task.dueDate}T${task.dueTime || '00:00'}:00`);

  if (task.dueTime) return dueDate < new Date();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return dueDate < today;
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

  if (task.dueDate || task.dueTime) {
    const dueDate = document.createElement('span');
    dueDate.className = `due-badge${isOverdue(task) ? ' is-overdue' : ''}`;
    const dueLabel = task.dueDate
      ? `${isOverdue(task) ? 'Vencida' : 'Vence'} · ${formatDueDate(task.dueDate)}`
      : 'Hora';
    dueDate.textContent = `${dueLabel}${task.dueTime ? ` · ${task.dueTime}` : ''}`;
    meta.appendChild(dueDate);
  }

  content.appendChild(meta);

  const actions = document.createElement('div');
  actions.className = 'task-actions';

  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.className = 'edit-task';
  editButton.textContent = 'Editar';
  editButton.setAttribute('aria-label', `Editar ${task.title}`);
  editButton.addEventListener('click', () => editTask(task.id));

  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'delete-task';
  deleteButton.textContent = 'Eliminar';
  deleteButton.setAttribute('aria-label', `Eliminar ${task.title}`);
  deleteButton.addEventListener('click', () => deleteTask(task.id));

  actions.append(editButton, deleteButton);
  body.append(completion, content, actions);
  card.appendChild(body);
  return card;
}

function showToast(title, message) {
  const toast = document.createElement('div');
  toast.className = 'notification-toast';
  toast.setAttribute('role', 'status');

  const content = document.createElement('div');
  const heading = document.createElement('strong');
  heading.textContent = title;
  const detail = document.createElement('p');
  detail.textContent = message;
  content.append(heading, detail);

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'notification-close';
  closeButton.setAttribute('aria-label', 'Cerrar notificación');
  closeButton.textContent = '×';
  closeButton.addEventListener('click', () => toast.remove());

  toast.append(content, closeButton);
  notificationStack.appendChild(toast);
  window.setTimeout(() => toast.remove(), 10000);
}

function updateNotificationPermissionButton() {
  if (!('Notification' in window)) {
    notificationPermissionButton.textContent = 'Avisos en pantalla';
    notificationPermissionButton.disabled = true;
    notificationPermissionButton.title = 'Este navegador no permite notificaciones del sistema.';
    return;
  }

  const permission = Notification.permission;
  notificationPermissionButton.disabled = permission !== 'default';
  notificationPermissionButton.textContent = permission === 'granted'
    ? 'Avisos activos'
    : permission === 'denied'
      ? 'Avisos bloqueados'
      : 'Activar avisos';
}

async function enableNotifications() {
  if (!('Notification' in window)) {
    showToast('Avisos en pantalla', 'Recibirás avisos mientras Taskly esté abierta.');
    return;
  }

  try {
    const permission = await Notification.requestPermission();
    updateNotificationPermissionButton();
    showToast(
      permission === 'granted' ? 'Avisos activados' : 'Avisos del navegador desactivados',
      permission === 'granted'
        ? 'También recibirás notificaciones del sistema mientras Taskly esté abierta.'
        : 'Los avisos aparecerán dentro de Taskly mientras esté abierta.'
    );
  } catch (error) {
    console.error('No fue posible solicitar permiso para las notificaciones.', error);
    showToast('No se pudo activar el permiso', 'Puedes seguir recibiendo avisos dentro de Taskly mientras esté abierta.');
  }
}

function notifyTask(task) {
  const title = `Es hora de realizar: ${task.title}`;
  const detail = `Programada para las ${task.dueTime}.`;
  playAlertSound();
  showToast(title, detail);
  announce(title);

  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification('Taskly · Tarea pendiente', {
        body: `${task.title} · ${task.dueTime}`,
        tag: `task-${task.id}`
      });
    } catch (error) {
      console.error('No fue posible mostrar la notificación del sistema.', error);
    }
  }
}

function playAlertSound() {
  if (!alertSoundEnabled || !alertAudioContext || alertAudioContext.state !== 'running') return;

  [880, 660].forEach((frequency, index) => {
    const startTime = alertAudioContext.currentTime + index * 0.2;
    const oscillator = alertAudioContext.createOscillator();
    const volume = alertAudioContext.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, startTime);
    volume.gain.setValueAtTime(0.0001, startTime);
    volume.gain.exponentialRampToValueAtTime(0.12, startTime + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.16);
    oscillator.connect(volume);
    volume.connect(alertAudioContext.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + 0.17);
  });
}

async function toggleAlertSound() {
  if (alertSoundEnabled) {
    alertSoundEnabled = false;
    alertSoundToggle.textContent = 'Activar sonido';
    showToast('Sonido desactivado', 'Las alertas seguirán apareciendo en pantalla.');
    return;
  }

  if (!window.AudioContext) {
    alertSoundToggle.disabled = true;
    alertSoundToggle.textContent = 'Sonido no disponible';
    showToast('Sonido no disponible', 'Este navegador no es compatible con alertas sonoras.');
    return;
  }

  try {
    if (!alertAudioContext) alertAudioContext = new window.AudioContext();
    await alertAudioContext.resume();
    alertSoundEnabled = true;
    alertSoundToggle.textContent = 'Silenciar sonido';
    showToast('Sonido activado', 'Se reproducirá cuando llegue la hora de una tarea.');
    playAlertSound();
  } catch (error) {
    console.error('No fue posible activar el sonido de las alertas.', error);
    showToast('No se pudo activar el sonido', 'Puedes seguir recibiendo avisos en pantalla.');
  }
}

function checkDueTasks() {
  const tasks = getStoredTasks();
  const now = Date.now();
  let hasUpdates = false;

  tasks.forEach(task => {
    if (task.completed || task.notificationSent || !task.dueDate || !task.dueTime) return;

    const dueAt = new Date(`${task.dueDate}T${task.dueTime}:00`).getTime();
    if (Number.isNaN(dueAt) || dueAt > now) return;

    task.notificationSent = true;
    hasUpdates = true;

    if (now - dueAt <= NOTIFICATION_GRACE_PERIOD) {
      notifyTask(task);
    }
  });

  if (hasUpdates) saveStoredTasks(tasks);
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
dueDateInput.addEventListener('input', () => dueDateInput.setCustomValidity(''));
form.addEventListener('submit', saveTask);
cancelEditButton.addEventListener('click', () => {
  resetTaskForm();
  titleInput.focus();
  announce('Edición cancelada.');
});
notificationPermissionButton.addEventListener('click', enableNotifications);
alertSoundToggle.addEventListener('click', toggleAlertSound);
searchInput.addEventListener('input', getTasks);
statusFilter.addEventListener('change', getTasks);

updateNotificationPermissionButton();
if (!window.AudioContext) {
  alertSoundToggle.disabled = true;
  alertSoundToggle.textContent = 'Sonido no disponible';
}
getTasks();
checkDueTasks();
window.setInterval(checkDueTasks, 15000);
