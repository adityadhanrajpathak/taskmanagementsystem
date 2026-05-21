/* ═══════════════════════════════════════════════
   Task UI Controller — Kanban Board, CRUD & Drag-and-Drop
   ═══════════════════════════════════════════════ */
const TaskManager = {
    state: {
        tasks: [],
        filters: {
            status: '',
            priority: '',
            search: ''
        },
        editingTaskId: null,
        isLoading: false,
        draggedTaskId: null
    },

    initialized: false,

    init() {
        if (this.initialized) return;
        this.initialized = true;

        // New task button
        document.getElementById('new-task-btn').addEventListener('click', () => this.openModal());

        // Filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const filter = btn.dataset.filter;
                this.updateFilters('status', filter === 'all' ? '' : filter);
            });
        });

        // Priority filter
        document.getElementById('priority-filter').addEventListener('change', (e) => {
            this.updateFilters('priority', e.target.value);
        });

        // Search input (debounced)
        let searchTimer;
        document.getElementById('search-input').addEventListener('input', (e) => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => {
                this.updateFilters('search', e.target.value.trim());
            }, 300);
        });

        // Modal events
        document.getElementById('modal-close').addEventListener('click', () => this.closeModal());
        document.getElementById('modal-cancel').addEventListener('click', () => this.closeModal());
        document.getElementById('modal-delete').addEventListener('click', () => this.showConfirmDelete());
        document.getElementById('task-form').addEventListener('submit', (e) => this.handleSave(e));

        // Modal overlay close
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', () => this.closeModal());
        });

        // Confirm modal
        document.getElementById('confirm-cancel').addEventListener('click', () => this.closeConfirmModal());
        document.getElementById('confirm-delete').addEventListener('click', () => this.handleDelete());

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeModal();
                this.closeConfirmModal();
            }
            // Press 'N' to create a new task (when not typing in an input)
            if (e.key === 'n' || e.key === 'N') {
                const tag = document.activeElement.tagName;
                const isModal = !document.getElementById('task-modal').classList.contains('hidden');
                if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !isModal) {
                    e.preventDefault();
                    this.openModal();
                }
            }
        });

        // WebSocket events for real-time updates
        window.addEventListener('ws:task_created', () => this.loadTasks());
        window.addEventListener('ws:task_updated', () => this.loadTasks());
        window.addEventListener('ws:task_deleted', () => this.loadTasks());

        // Welcome hero button
        const welcomeBtn = document.getElementById('welcome-new-task-btn');
        if (welcomeBtn) {
            welcomeBtn.addEventListener('click', () => this.openModal());
        }

        // Setup drag-and-drop on columns
        this.setupDragAndDrop();

        // Initial load
        this.loadTasks();
    },

    /* ─────────────────────────────────────────
       DRAG-AND-DROP
       ───────────────────────────────────────── */
    setupDragAndDrop() {
        const columns = document.querySelectorAll('.kanban-column');

        columns.forEach(column => {
            const list = column.querySelector('.task-list');

            list.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                column.classList.add('drag-over');

                // Show drop indicator
                const afterElement = this.getDragAfterElement(list, e.clientY);
                const indicator = list.querySelector('.drop-indicator');
                if (!indicator) {
                    const div = document.createElement('div');
                    div.className = 'drop-indicator';
                    if (afterElement) {
                        list.insertBefore(div, afterElement);
                    } else {
                        list.appendChild(div);
                    }
                }
            });

            list.addEventListener('dragleave', (e) => {
                // Only remove if leaving the column entirely
                if (!column.contains(e.relatedTarget)) {
                    column.classList.remove('drag-over');
                    const indicator = list.querySelector('.drop-indicator');
                    if (indicator) indicator.remove();
                }
            });

            list.addEventListener('drop', (e) => {
                e.preventDefault();
                column.classList.remove('drag-over');

                const indicator = list.querySelector('.drop-indicator');
                if (indicator) indicator.remove();

                const taskId = e.dataTransfer.getData('text/plain');
                const newStatus = column.dataset.status;

                if (taskId && newStatus) {
                    this.handleDrop(taskId, newStatus);
                }
            });
        });
    },

    getDragAfterElement(list, y) {
        const draggableElements = [...list.querySelectorAll('.task-card:not(.dragging)')];

        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            if (offset < 0 && offset > closest.offset) {
                return { offset, element: child };
            }
            return closest;
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    },

    async handleDrop(taskId, newStatus) {
        const task = this.state.tasks.find(t => t.id === taskId);
        if (!task || task.status === newStatus) return;

        try {
            await API.updateTask(taskId, { status: newStatus });
            this.showToast(`Task moved to ${this.statusLabel(newStatus)}`, 'success');
            await this.loadTasks();
        } catch (err) {
            this.showToast(err.message, 'error');
        }
    },

    statusLabel(status) {
        const labels = { 'todo': 'To Do', 'in-progress': 'In Progress', 'done': 'Done' };
        return labels[status] || status;
    },

    /* ─────────────────────────────────────────
       LOADING & RENDERING
       ───────────────────────────────────────── */
    async loadTasks() {
        try {
            this.showSkeletons();
            const data = await API.getTasks(this.state.filters);
            this.state.tasks = data.tasks || [];
            this.renderBoard();
            this.updateStats();
            this.updateWelcomeHero();
        } catch (err) {
            console.error('Failed to load tasks:', err);
            this.showToast('Failed to load tasks', 'error');
            this.clearSkeletons();
        }
    },

    showSkeletons() {
        if (this.state.tasks.length > 0) return; // Only show on first load
        const lists = {
            'todo': document.getElementById('list-todo'),
            'in-progress': document.getElementById('list-in-progress'),
            'done': document.getElementById('list-done')
        };

        Object.values(lists).forEach(list => {
            list.innerHTML = '';
            for (let i = 0; i < 2; i++) {
                const skeleton = document.createElement('div');
                skeleton.className = 'skeleton-card';
                skeleton.innerHTML = `
                    <div class="skeleton-line medium"></div>
                    <div class="skeleton-line short"></div>
                `;
                list.appendChild(skeleton);
            }
        });
    },

    clearSkeletons() {
        document.querySelectorAll('.skeleton-card').forEach(el => el.remove());
    },

    renderBoard() {
        const lists = {
            'todo': document.getElementById('list-todo'),
            'in-progress': document.getElementById('list-in-progress'),
            'done': document.getElementById('list-done')
        };

        // Clear all lists
        Object.values(lists).forEach(list => list.innerHTML = '');

        // Group tasks by status
        const grouped = { 'todo': [], 'in-progress': [], 'done': [] };
        this.state.tasks.forEach(task => {
            if (grouped[task.status]) {
                grouped[task.status].push(task);
            }
        });

        // Render cards into columns
        Object.entries(grouped).forEach(([status, tasks]) => {
            const list = lists[status];
            if (tasks.length === 0) {
                // Show empty state
                const emptyState = document.createElement('div');
                emptyState.className = 'task-list-empty';
                const emptyIcons = { 'todo': '📝', 'in-progress': '🔄', 'done': '🎉' };
                const emptyMessages = {
                    'todo': 'No tasks to do yet',
                    'in-progress': 'Nothing in progress',
                    'done': 'No completed tasks'
                };
                emptyState.innerHTML = `
                    <span class="empty-icon">${emptyIcons[status]}</span>
                    <span class="empty-text">${emptyMessages[status]}</span>
                `;
                list.appendChild(emptyState);
            } else {
                tasks.forEach((task, index) => {
                    const card = this.createTaskCard(task, index);
                    list.appendChild(card);
                });
            }
        });

        // Update column counts
        document.getElementById('count-todo').textContent = grouped['todo'].length;
        document.getElementById('count-in-progress').textContent = grouped['in-progress'].length;
        document.getElementById('count-done').textContent = grouped['done'].length;
    },

    createTaskCard(task, index) {
        const card = document.createElement('div');
        card.className = 'task-card';
        card.dataset.id = task.id;
        card.dataset.priority = task.priority;
        card.style.animationDelay = `${index * 0.06}s`;

        // Make card draggable
        card.draggable = true;
        card.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', task.id);
            e.dataTransfer.effectAllowed = 'move';
            this.state.draggedTaskId = task.id;
            // Small delay so the card gets the dragging class after the drag image is captured
            requestAnimationFrame(() => {
                card.classList.add('dragging');
            });
        });
        card.addEventListener('dragend', () => {
            card.classList.remove('dragging');
            this.state.draggedTaskId = null;
            // Clean up any lingering drag-over states
            document.querySelectorAll('.kanban-column').forEach(col => col.classList.remove('drag-over'));
            document.querySelectorAll('.drop-indicator').forEach(ind => ind.remove());
        });

        // Format due date
        let dateHtml = '';
        if (task.due_date) {
            const dueDate = new Date(task.due_date);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const isOverdue = dueDate < today && task.status !== 'done';
            const dateStr = dueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            dateHtml = `<span class="task-card-date ${isOverdue ? 'overdue' : ''}">${isOverdue ? '⚠️ ' : '📅 '}${dateStr}</span>`;
        }

        // Priority badge
        const priorityLabels = {
            low: 'Low',
            medium: 'Medium',
            high: 'High',
            critical: 'Critical'
        };

        card.innerHTML = `
            <div class="task-card-title">${this.escapeHtml(task.title)}</div>
            ${task.description ? `<div class="task-card-desc">${this.escapeHtml(task.description)}</div>` : ''}
            <div class="task-card-footer">
                ${dateHtml || '<span></span>'}
                <span class="priority-badge ${task.priority}">${priorityLabels[task.priority]}</span>
            </div>
        `;

        card.addEventListener('click', (e) => {
            // Don't open modal if the card was just dragged
            if (!card.classList.contains('dragging')) {
                this.openModal(task);
            }
        });
        return card;
    },

    /* ─────────────────────────────────────────
       MODAL CRUD
       ───────────────────────────────────────── */
    openModal(task = null) {
        const modal = document.getElementById('task-modal');
        const title = document.getElementById('modal-title');
        const deleteBtn = document.getElementById('modal-delete');
        const form = document.getElementById('task-form');

        if (task) {
            // Edit mode
            this.state.editingTaskId = task.id;
            title.textContent = 'Edit Task';
            deleteBtn.classList.remove('hidden');

            document.getElementById('task-title').value = task.title;
            document.getElementById('task-description').value = task.description || '';
            document.getElementById('task-status').value = task.status;
            document.getElementById('task-priority').value = task.priority;
            document.getElementById('task-due-date').value = task.due_date || '';
        } else {
            // Create mode
            this.state.editingTaskId = null;
            title.textContent = 'New Task';
            deleteBtn.classList.add('hidden');
            form.reset();
            document.getElementById('task-priority').value = 'medium';
        }

        modal.classList.remove('hidden');
        document.getElementById('task-title').focus();
    },

    closeModal() {
        const modal = document.getElementById('task-modal');
        modal.classList.add('hidden');
        this.state.editingTaskId = null;
        document.getElementById('task-form').reset();
    },

    async handleSave(e) {
        e.preventDefault();

        const title = document.getElementById('task-title').value.trim();
        const description = document.getElementById('task-description').value.trim();
        const status = document.getElementById('task-status').value;
        const priority = document.getElementById('task-priority').value;
        const due_date = document.getElementById('task-due-date').value || null;

        if (!title) {
            this.showToast('Task title is required', 'error');
            return;
        }

        const taskData = { title, description, status, priority, due_date };
        const saveBtn = document.getElementById('modal-save');
        saveBtn.disabled = true;

        try {
            if (this.state.editingTaskId) {
                await API.updateTask(this.state.editingTaskId, taskData);
                this.showToast('Task updated successfully', 'success');
            } else {
                await API.createTask(taskData);
                this.showToast('Task created successfully', 'success');
            }
            this.closeModal();
            await this.loadTasks();
        } catch (err) {
            this.showToast(err.message, 'error');
        } finally {
            saveBtn.disabled = false;
        }
    },

    showConfirmDelete() {
        document.getElementById('confirm-modal').classList.remove('hidden');
    },

    closeConfirmModal() {
        document.getElementById('confirm-modal').classList.add('hidden');
    },

    async handleDelete() {
        if (!this.state.editingTaskId) return;

        const deleteBtn = document.getElementById('confirm-delete');
        deleteBtn.disabled = true;

        try {
            await API.deleteTask(this.state.editingTaskId);
            this.showToast('Task deleted', 'success');
            this.closeConfirmModal();
            this.closeModal();
            await this.loadTasks();
        } catch (err) {
            this.showToast(err.message, 'error');
        } finally {
            deleteBtn.disabled = false;
        }
    },

    /* ─────────────────────────────────────────
       FILTERS & STATS
       ───────────────────────────────────────── */
    updateFilters(type, value) {
        this.state.filters[type] = value;
        this.loadTasks();
    },

    updateStats() {
        const tasks = this.state.tasks;
        const total = tasks.length;
        const completed = tasks.filter(t => t.status === 'done').length;
        const pending = total - completed;
        const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

        this.animateNumber('stat-total', total);
        this.animateNumber('stat-completed', completed);
        this.animateNumber('stat-pending', pending);

        // Update progress ring
        this.updateProgressRing(percent);
    },

    updateProgressRing(percent) {
        const circle = document.getElementById('progress-ring-circle');
        const text = document.getElementById('progress-ring-text');
        const statPercent = document.getElementById('stat-percent');

        if (!circle) return;

        const circumference = 2 * Math.PI * 22; // r=22
        const offset = circumference - (percent / 100) * circumference;
        circle.style.strokeDashoffset = offset;

        if (text) text.textContent = `${percent}%`;
        if (statPercent) statPercent.textContent = `${percent}%`;
    },

    animateNumber(elementId, target) {
        const el = document.getElementById(elementId);
        if (!el) return;
        const current = parseInt(el.textContent) || 0;
        if (current === target) return;

        const duration = 400;
        const steps = 20;
        const increment = (target - current) / steps;
        let step = 0;

        const timer = setInterval(() => {
            step++;
            el.textContent = Math.round(current + increment * step);
            if (step >= steps) {
                el.textContent = target;
                clearInterval(timer);
            }
        }, duration / steps);
    },

    /* ─────────────────────────────────────────
       TOASTS & UTILS
       ───────────────────────────────────────── */
    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icons = { success: '✅', error: '❌', info: 'ℹ️' };
        toast.innerHTML = `
            <span class="toast-icon">${icons[type] || icons.info}</span>
            <span>${this.escapeHtml(message)}</span>
        `;

        container.appendChild(toast);

        // Auto-remove after 3 seconds
        setTimeout(() => {
            toast.classList.add('fade-out');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    reset() {
        this.state.tasks = [];
        this.state.filters = { status: '', priority: '', search: '' };
        this.state.editingTaskId = null;
        this.state.draggedTaskId = null;
        this.initialized = false;
    },

    /* ─────────────────────────────────────────
       WELCOME HERO
       ───────────────────────────────────────── */
    updateWelcomeHero() {
        const hero = document.getElementById('welcome-hero');
        const board = document.getElementById('task-board');
        const stats = document.getElementById('task-stats');
        if (!hero) return;

        const noFiltersActive = !this.state.filters.status && !this.state.filters.priority && !this.state.filters.search;

        if (this.state.tasks.length === 0 && noFiltersActive) {
            hero.classList.remove('hidden');
            if (board) board.classList.add('hidden');
            if (stats) stats.classList.add('hidden');
        } else {
            hero.classList.add('hidden');
            if (board) board.classList.remove('hidden');
            if (stats) stats.classList.remove('hidden');
        }
    }
};

window.TaskManager = TaskManager;
