// Simple to-do list. Everything lives in localStorage under "tasks.v1".

(function () {
  var KEY = 'tasks.v1';

  var list = document.getElementById('list');
  var form = document.getElementById('composer');
  var input = document.getElementById('task-input');
  var errorBox = document.getElementById('error');
  var count = document.getElementById('count');
  var empty = document.getElementById('empty');
  var emptyTitle = document.getElementById('empty-title');
  var emptyText = document.getElementById('empty-text');
  var filters = document.querySelector('.filters');
  var clearBtn = document.getElementById('clear-completed');
  var today = document.getElementById('today');

  var tasks = read();
  var filter = 'all';   // all | active | completed
  var editing = null;   // id of the task open in edit mode
  var errorTimer;

  // ---------- storage ----------

  function read() {
    var saved;
    try {
      saved = JSON.parse(localStorage.getItem(KEY));
    } catch (e) {
      return [];  // bad or missing data, start empty
    }
    if (!Array.isArray(saved)) return [];

    return saved.filter(function (t) {
      return t && typeof t.text === 'string' && t.text.trim();
    }).map(function (t) {
      return {
        id: t.id || uid(),
        text: t.text.trim().slice(0, 160),
        done: !!t.done,
        createdAt: t.createdAt || Date.now(),
        updatedAt: t.updatedAt || t.createdAt || Date.now()
      };
    });
  }

  function write() {
    try {
      localStorage.setItem(KEY, JSON.stringify(tasks));
    } catch (e) {
      warn('Could not save — browser storage is full or blocked.');
    }
  }

  // ---------- little helpers ----------

  function uid() {
    return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function warn(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
    clearTimeout(errorTimer);
    errorTimer = setTimeout(function () { errorBox.hidden = true; }, 3500);
  }

  // task text is user input, so it goes through here before hitting innerHTML
  function esc(str) {
    return str.replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function when(ts) {
    var d = new Date(ts);
    var time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return d.getDate() + ' ' + d.toLocaleString('en-GB', { month: 'short' }) + ', ' + time;
  }

  function find(id) {
    for (var i = 0; i < tasks.length; i++) {
      if (tasks[i].id === id) return tasks[i];
    }
    return null;
  }

  function visible(t) {
    if (filter === 'active') return !t.done;
    if (filter === 'completed') return t.done;
    return true;
  }

  // ---------- actions ----------

  function add(text) {
    var clean = text.trim().replace(/\s+/g, ' ').slice(0, 160);
    if (!clean) {
      warn('Type a task first.');
      return false;
    }

    var now = Date.now();
    tasks.unshift({
      id: uid(),
      text: clean,
      done: false,
      createdAt: now,
      updatedAt: now
    });

    write();
    render();
    return true;
  }

  function toggle(id) {
    var t = find(id);
    if (!t) return;
    t.done = !t.done;
    t.updatedAt = Date.now();
    write();
    render();
  }

  function remove(id) {
    tasks = tasks.filter(function (t) { return t.id !== id; });
    if (editing === id) editing = null;
    write();
    render();
  }

  function edit(id) {
    editing = id;
    render();
  }

  function save(id, text) {
    var t = find(id);
    var clean = text.trim().replace(/\s+/g, ' ').slice(0, 160);

    if (!clean) {
      warn("A task can't be empty.");
      return;
    }

    if (t && clean !== t.text) {
      t.text = clean;
      t.updatedAt = Date.now();
      write();
    }

    editing = null;
    render();
  }

  function clearDone() {
    tasks = tasks.filter(function (t) { return !t.done; });
    write();
    render();
  }

  // ---------- drawing ----------

  function row(t) {
    var isEditing = editing === t.id;
    var html = '<li class="task' + (t.done ? ' is-done' : '') + '" data-id="' + t.id + '">';

    html += '<button class="task__check" type="button" data-action="toggle" aria-label="' +
      (t.done ? 'Mark as active' : 'Mark as completed') + '">' +
      '<i class="' + (t.done ? 'ri-checkbox-circle-fill' : 'ri-checkbox-blank-circle-line') + '"></i>' +
      '</button>';

    html += '<div class="task__body">';

    if (isEditing) {
      html += '<div class="task__edit">' +
        '<input type="text" maxlength="160" value="' + esc(t.text) + '" aria-label="Edit task">' +
        '<button class="icon-btn icon-btn--save" type="button" data-action="save" aria-label="Save changes"><i class="ri-check-line"></i></button>' +
        '<button class="icon-btn" type="button" data-action="cancel" aria-label="Cancel editing"><i class="ri-close-line"></i></button>' +
        '</div>';
    } else {
      html += '<span class="task__text">' + esc(t.text) + '</span>' +
        '<span class="task__meta">' + (t.done ? 'Completed' : 'Added') + ' · ' +
        when(t.done ? t.updatedAt : t.createdAt) + '</span>';
    }

    html += '</div>';

    if (!isEditing) {
      html += '<div class="task__actions">' +
        '<button class="icon-btn" type="button" data-action="edit" aria-label="Edit task"><i class="ri-pencil-line"></i></button>' +
        '<button class="icon-btn icon-btn--delete" type="button" data-action="delete" aria-label="Delete task"><i class="ri-delete-bin-line"></i></button>' +
        '</div>';
    }

    return html + '</li>';
  }

  function render() {
    var shown = tasks.filter(visible);

    list.innerHTML = shown.map(row).join('');

    var left = tasks.filter(function (t) { return !t.done; }).length;
    count.textContent = left + (left === 1 ? ' task left' : ' tasks left');

    empty.hidden = shown.length > 0;
    if (!shown.length) {
      if (!tasks.length) {
        emptyTitle.textContent = 'No tasks yet';
        emptyText.textContent = 'Add your first task above to get started.';
      } else if (filter === 'active') {
        emptyTitle.textContent = 'Nothing active';
        emptyText.textContent = 'Every task is completed. Nice work.';
      } else {
        emptyTitle.textContent = 'Nothing completed yet';
        emptyText.textContent = 'Tick a task to mark it as done.';
      }
    }

    clearBtn.hidden = !tasks.some(function (t) { return t.done; });

    Array.prototype.forEach.call(filters.children, function (btn) {
      var on = btn.dataset.filter === filter;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on);
    });

    // put the cursor back in the box after re-rendering an edit
    if (editing) {
      var box = list.querySelector('.task__edit input');
      if (box) {
        box.focus();
        box.setSelectionRange(box.value.length, box.value.length);
      }
    }
  }

  // ---------- events ----------

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (add(input.value)) {
      input.value = '';
      input.focus();
    }
  });

  // one listener for every row button, including the ones drawn later
  list.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;

    var id = btn.closest('.task').dataset.id;

    switch (btn.dataset.action) {
      case 'toggle': toggle(id); break;
      case 'edit':   edit(id); break;
      case 'delete': remove(id); break;
      case 'cancel': editing = null; render(); break;
      case 'save':
        var box = list.querySelector('.task__edit input');
        if (box) save(id, box.value);
        break;
    }
  });

  // Enter saves an edit, Esc throws it away
  list.addEventListener('keydown', function (e) {
    if (!e.target.matches('.task__edit input')) return;

    var id = e.target.closest('.task').dataset.id;

    if (e.key === 'Enter') {
      e.preventDefault();
      save(id, e.target.value);
    } else if (e.key === 'Escape') {
      editing = null;
      render();
    }
  });

  // double-click the text to edit it, same as the pencil
  list.addEventListener('dblclick', function (e) {
    if (!e.target.matches('.task__text')) return;
    edit(e.target.closest('.task').dataset.id);
  });

  filters.addEventListener('click', function (e) {
    var btn = e.target.closest('.filter');
    if (!btn) return;
    filter = btn.dataset.filter;
    editing = null;
    render();
  });

  clearBtn.addEventListener('click', clearDone);

  // keep two open tabs in step
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    tasks = read();
    editing = null;
    render();
  });

  // ---------- start ----------

  var phone = window.matchMedia('(max-width: 560px)').matches;
  today.textContent = new Date().toLocaleDateString('en-GB', phone
    ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
    : { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  render();
})();
