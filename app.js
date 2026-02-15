const MotiMate = (function() {
    const STORAGE_KEYS = {
        TASKS: 'motimate_tasks',
        TAGS: 'motimate_tags',
        ACHIEVEMENTS: 'motimate_achievements',
        SETTINGS: 'motimate_settings'
    };

    const ACHIEVEMENTS_LIST = [
        { id: 'first_task', name: '第一步', description: '完成第一个任务', icon: '🎯', condition: (stats) => stats.completedCount >= 1 },
        { id: 'five_tasks', name: '小有成就', description: '累计完成5个任务', icon: '⭐', condition: (stats) => stats.completedCount >= 5 },
        { id: 'ten_tasks', name: '渐入佳境', description: '累计完成10个任务', icon: '🌟', condition: (stats) => stats.completedCount >= 10 },
        { id: 'fifty_tasks', name: '效率达人', description: '累计完成50个任务', icon: '💫', condition: (stats) => stats.completedCount >= 50 },
        { id: 'all_daily', name: '完美一天', description: '完成当日所有任务', icon: '🏆', condition: (stats) => stats.allDailyCompleted },
        { id: 'three_days', name: '坚持不懈', description: '连续3天完成任务', icon: '🔥', condition: (stats) => stats.streak >= 3 },
        { id: 'seven_days', name: '周冠军', description: '连续7天完成任务', icon: '👑', condition: (stats) => stats.streak >= 7 },
        { id: 'create_tag', name: '分类达人', description: '创建第一个标签', icon: '🏷️', condition: (stats) => stats.tagsCreated >= 1 },
        { id: 'five_tags', name: '井井有条', description: '创建5个标签', icon: '📊', condition: (stats) => stats.tagsCreated >= 5 },
        { id: 'early_bird', name: '早起鸟儿', description: '在早上8点前完成任务', icon: '🌅', condition: (stats) => stats.earlyBird }
    ];

    const ENCOURAGEMENTS = {
        add: [
            '新任务已登陆！加油！',
            '好的，记下来了！你可以的！',
            '又一个挑战来了，准备好迎接了吗？',
            '任务添加成功！一步步来，没问题的！',
            '收到！让我们一起把它搞定！'
        ],
        complete: [
            '干得漂亮！你又前进了一步！',
            '太棒了！继续保持这个势头！',
            '完美！你的努力正在开花结果！',
            '厉害！每完成一个任务，你就更强一点！',
            '好样的！成功就是这样积累起来的！'
        ],
        procrastinate: [
            '这个任务在向你招手呢，现在就把它拿下吧！',
            '别让这个任务等太久哦，行动起来！',
            '拖延是成功的小偷，现在就开始吧！',
            '任务在等待你的行动，你能行的！',
            '时间不等人，现在就处理它吧！'
        ],
        allComplete: [
            '太厉害了！今日任务全部完成！',
            '完美收官！你是效率大师！',
            '今日目标达成！为自己鼓掌！',
            '全部搞定！你今天的表现太棒了！'
        ]
    };

    let state = {
        tasks: [],
        tags: [],
        achievements: {},
        settings: { theme: 'light' },
        currentView: 'all',
        currentTagFilter: 'all',
        editingTaskId: null
    };

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    function saveToStorage() {
        localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(state.tasks));
        localStorage.setItem(STORAGE_KEYS.TAGS, JSON.stringify(state.tags));
        localStorage.setItem(STORAGE_KEYS.ACHIEVEMENTS, JSON.stringify(state.achievements));
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(state.settings));
    }

    function loadFromStorage() {
        try {
            const tasks = localStorage.getItem(STORAGE_KEYS.TASKS);
            const tags = localStorage.getItem(STORAGE_KEYS.TAGS);
            const achievements = localStorage.getItem(STORAGE_KEYS.ACHIEVEMENTS);
            const settings = localStorage.getItem(STORAGE_KEYS.SETTINGS);

            if (tasks) state.tasks = JSON.parse(tasks);
            if (tags) state.tags = JSON.parse(tags);
            if (achievements) state.achievements = JSON.parse(achievements);
            if (settings) state.settings = JSON.parse(settings);
        } catch (e) {
            console.error('Failed to load from storage:', e);
        }
    }

    function parseNaturalLanguage(text) {
        const result = { text: text, dueDate: null, suggestedTag: null };
        
        const timePatterns = [
            { regex: /明天|tomorrow/i, days: 1 },
            { regex: /后天|day after tomorrow/i, days: 2 },
            { regex: /下周[一二三四五六日天]|next (mon|tue|wed|thu|fri|sat|sun)/i, handler: 'nextWeek' },
            { regex: /本周[一二三四五六日天]|this (mon|tue|wed|thu|fri|sat|sun)/i, handler: 'thisWeek' },
            { regex: /(\d+)天后|in (\d+) days/i, handler: 'daysLater' },
            { regex: /(\d+)月(\d+)[日号]?/, handler: 'specificDate' }
        ];

        for (const pattern of timePatterns) {
            const match = text.match(pattern.regex);
            if (match) {
                const today = new Date();
                today.setHours(23, 59, 59, 999);
                
                if (pattern.days) {
                    const dueDate = new Date(today);
                    dueDate.setDate(dueDate.getDate() + pattern.days);
                    result.dueDate = dueDate.toISOString();
                    result.text = text.replace(pattern.regex, '').trim();
                } else if (pattern.handler === 'nextWeek') {
                    const dayMap = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 7, '天': 7 };
                    const dayMatch = match[0].match(/[一二三四五六日天]|mon|tue|wed|thu|fri|sat|sun/i);
                    if (dayMatch) {
                        const targetDay = dayMap[dayMatch[0]] || { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 }[dayMatch[0].toLowerCase()];
                        const dueDate = new Date(today);
                        const currentDay = dueDate.getDay() || 7;
                        const daysUntilNext = (7 - currentDay + targetDay) + (currentDay >= targetDay ? 7 : 0);
                        dueDate.setDate(dueDate.getDate() + daysUntilNext);
                        result.dueDate = dueDate.toISOString();
                        result.text = text.replace(pattern.regex, '').trim();
                    }
                } else if (pattern.handler === 'thisWeek') {
                    const dayMap = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 7, '天': 7 };
                    const dayMatch = match[0].match(/[一二三四五六日天]|mon|tue|wed|thu|fri|sat|sun/i);
                    if (dayMatch) {
                        const targetDay = dayMap[dayMatch[0]] || { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 }[dayMatch[0].toLowerCase()];
                        const dueDate = new Date(today);
                        const currentDay = dueDate.getDay() || 7;
                        const daysUntil = targetDay - currentDay;
                        if (daysUntil >= 0) {
                            dueDate.setDate(dueDate.getDate() + daysUntil);
                            result.dueDate = dueDate.toISOString();
                            result.text = text.replace(pattern.regex, '').trim();
                        }
                    }
                } else if (pattern.handler === 'daysLater') {
                    const days = parseInt(match[1] || match[2]);
                    const dueDate = new Date(today);
                    dueDate.setDate(dueDate.getDate() + days);
                    result.dueDate = dueDate.toISOString();
                    result.text = text.replace(pattern.regex, '').trim();
                } else if (pattern.handler === 'specificDate') {
                    const month = parseInt(match[1]);
                    const day = parseInt(match[2]);
                    const dueDate = new Date(new Date().getFullYear(), month - 1, day, 23, 59, 59);
                    if (dueDate > new Date()) {
                        result.dueDate = dueDate.toISOString();
                        result.text = text.replace(pattern.regex, '').trim();
                    }
                }
                break;
            }
        }

        const tagKeywords = {
            '工作': ['工作', '会议', '报告', '项目', '写代码', '加班', '上班', 'office', 'work', 'meeting'],
            '生活': ['生活', '买菜', '做饭', '打扫', '洗衣', '家务'],
            '购物': ['买', '购物', '订购', '下单', '淘宝', '京东', '拼多多'],
            '学习': ['学习', '看书', '读书', '课程', '作业', '考试', '复习'],
            '健康': ['健身', '运动', '跑步', '医院', '体检', '吃药', '锻炼'],
            '沟通': ['打电话', '发邮件', '联系', '回复', '微信', '沟通']
        };

        for (const [tag, keywords] of Object.entries(tagKeywords)) {
            for (const keyword of keywords) {
                if (text.toLowerCase().includes(keyword.toLowerCase())) {
                    const existingTag = state.tags.find(t => t.name === tag);
                    if (existingTag) {
                        result.suggestedTag = existingTag.id;
                    }
                    break;
                }
            }
            if (result.suggestedTag) break;
        }

        return result;
    }

    function addTask(text, priority = 'medium', tagId = null, dueDate = null) {
        const parsed = parseNaturalLanguage(text);
        const task = {
            id: generateId(),
            text: parsed.text,
            completed: false,
            priority: priority,
            tagId: parsed.suggestedTag || tagId,
            dueDate: parsed.dueDate || dueDate,
            createdAt: new Date().toISOString(),
            completedAt: null
        };
        
        state.tasks.unshift(task);
        saveToStorage();
        renderTasks();
        updateEnergyBar();
        showEncouragement('add');
        checkAchievements();
        return task;
    }

    function toggleTask(id) {
        const task = state.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            task.completedAt = task.completed ? new Date().toISOString() : null;
            saveToStorage();
            renderTasks();
            updateEnergyBar();
            
            if (task.completed) {
                showEncouragement('complete');
                checkAchievements();
            }
        }
    }

    function updateTask(id, updates) {
        const task = state.tasks.find(t => t.id === id);
        if (task) {
            Object.assign(task, updates);
            saveToStorage();
            renderTasks();
            updateEnergyBar();
        }
    }

    function deleteTask(id) {
        const index = state.tasks.findIndex(t => t.id === id);
        if (index > -1) {
            const taskElement = document.querySelector(`[data-task-id="${id}"]`);
            if (taskElement) {
                taskElement.classList.add('removing');
                setTimeout(() => {
                    state.tasks.splice(index, 1);
                    saveToStorage();
                    renderTasks();
                    updateEnergyBar();
                }, 300);
            } else {
                state.tasks.splice(index, 1);
                saveToStorage();
                renderTasks();
                updateEnergyBar();
            }
        }
    }

    function clearCompletedTasks() {
        state.tasks = state.tasks.filter(t => !t.completed);
        saveToStorage();
        renderTasks();
        updateEnergyBar();
        showToast('已清除所有完成的任务', 'success');
    }

    function addTag(name, color) {
        if (state.tags.some(t => t.name === name)) {
            showToast('标签名称已存在', 'error');
            return null;
        }
        
        const tag = {
            id: generateId(),
            name: name,
            color: color,
            createdAt: new Date().toISOString()
        };
        
        state.tags.push(tag);
        saveToStorage();
        renderTagFilters();
        updateTagSelects();
        checkAchievements();
        return tag;
    }

    function deleteTag(id) {
        state.tags = state.tags.filter(t => t.id !== id);
        state.tasks.forEach(task => {
            if (task.tagId === id) {
                task.tagId = null;
            }
        });
        saveToStorage();
        renderTagFilters();
        renderTasks();
        updateTagSelects();
    }

    function getFilteredTasks() {
        let filtered = [...state.tasks];
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayEnd = new Date(today);
        todayEnd.setHours(23, 59, 59, 999);

        switch (state.currentView) {
            case 'today':
                filtered = filtered.filter(t => {
                    if (!t.dueDate) return false;
                    const dueDate = new Date(t.dueDate);
                    return dueDate >= today && dueDate <= todayEnd;
                });
                break;
            case 'pending':
                filtered = filtered.filter(t => !t.completed);
                break;
            case 'completed':
                filtered = filtered.filter(t => t.completed);
                break;
        }

        if (state.currentTagFilter !== 'all') {
            filtered = filtered.filter(t => t.tagId === state.currentTagFilter);
        }

        return filtered;
    }

    function renderTasks() {
        const taskList = document.getElementById('taskList');
        const emptyState = document.getElementById('emptyState');
        const tasksCount = document.getElementById('tasksCount');
        const filtered = getFilteredTasks();
        
        tasksCount.textContent = `${filtered.length} 个任务`;

        if (filtered.length === 0) {
            taskList.innerHTML = '';
            emptyState.classList.remove('hidden');
            return;
        }

        emptyState.classList.add('hidden');
        
        taskList.innerHTML = filtered.map(task => {
            const tag = state.tags.find(t => t.id === task.tagId);
            const dueInfo = getDueInfo(task.dueDate);
            
            return `
                <li class="task-item ${task.completed ? 'completed' : ''} priority-${task.priority}" data-task-id="${task.id}">
                    <div class="task-checkbox ${task.completed ? 'checked' : ''}" data-action="toggle"></div>
                    <div class="task-content">
                        <div class="task-text" data-action="edit">${escapeHtml(task.text)}</div>
                        <div class="task-meta">
                            ${tag ? `<span class="task-tag" style="background-color: ${tag.color}">${escapeHtml(tag.name)}</span>` : ''}
                            ${task.dueDate ? `<span class="task-due ${dueInfo.class}" data-action="date" data-task-id="${task.id}"><i class="fas fa-calendar"></i> ${dueInfo.text}</span>` : ''}
                        </div>
                    </div>
                    <div class="task-actions">
                        <button class="task-action-btn" data-action="edit" title="编辑">
                            <i class="fas fa-pen"></i>
                        </button>
                        <button class="task-action-btn delete" data-action="delete" title="删除">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </li>
            `;
        }).join('');
    }

    function getDueInfo(dueDate) {
        if (!dueDate) return { text: '', class: '' };
        
        const now = new Date();
        const due = new Date(dueDate);
        const diffMs = due - now;
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        
        const formatDate = (date) => {
            const month = date.getMonth() + 1;
            const day = date.getDate();
            return `${month}月${day}日`;
        };

        if (diffMs < 0) {
            return { text: '已过期', class: 'overdue' };
        } else if (diffDays === 0) {
            return { text: '今天', class: 'soon' };
        } else if (diffDays === 1) {
            return { text: '明天', class: 'soon' };
        } else if (diffDays <= 3) {
            return { text: `${diffDays}天后`, class: 'soon' };
        } else {
            return { text: formatDate(due), class: '' };
        }
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function renderTagFilters() {
        const tagFilters = document.getElementById('tagFilters');
        
        tagFilters.innerHTML = `
            <button class="tag-filter-btn ${state.currentTagFilter === 'all' ? 'active' : ''}" data-tag="all">
                <i class="fas fa-tags"></i> 全部标签
            </button>
            ${state.tags.map(tag => `
                <button class="tag-filter-btn ${state.currentTagFilter === tag.id ? 'active' : ''}" data-tag="${tag.id}" style="border-color: ${tag.color}; color: ${tag.color}">
                    <i class="fas fa-tag"></i> ${escapeHtml(tag.name)}
                </button>
            `).join('')}
        `;
    }

    function updateTagSelects() {
        const tagSelect = document.getElementById('tagSelect');
        const editTag = document.getElementById('editTag');
        
        const options = `
            <option value="">无标签</option>
            ${state.tags.map(tag => `<option value="${tag.id}">${escapeHtml(tag.name)}</option>`).join('')}
        `;
        
        tagSelect.innerHTML = options;
        editTag.innerHTML = options;
    }

    function updateEnergyBar() {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayEnd = new Date(today);
        todayEnd.setHours(23, 59, 59, 999);

        const todayTasks = state.tasks.filter(t => {
            if (!t.dueDate) return false;
            const dueDate = new Date(t.dueDate);
            return dueDate >= today && dueDate <= todayEnd;
        });

        const total = todayTasks.length;
        const completed = todayTasks.filter(t => t.completed).length;
        const percentage = total > 0 ? (completed / total) * 100 : 0;

        const energyFill = document.getElementById('energyFill');
        const energyStats = document.getElementById('energyStats');
        
        energyStats.textContent = `${completed}/${total}`;
        energyFill.style.width = `${percentage}%`;

        if (percentage === 100 && total > 0) {
            energyFill.classList.add('full');
            if (!state.achievements.all_daily_unlocked) {
                showCelebration();
                state.achievements.all_daily_unlocked = true;
                saveToStorage();
            }
        } else {
            energyFill.classList.remove('full');
        }
    }

    function showEncouragement(type) {
        const messages = ENCOURAGEMENTS[type];
        if (!messages) return;
        
        const message = messages[Math.floor(Math.random() * messages.length)];
        const element = document.getElementById('encouragementMessage');
        
        element.textContent = message;
        element.classList.add('show');
        
        setTimeout(() => {
            element.classList.remove('show');
        }, 3000);
    }

    function checkAchievements() {
        const stats = calculateStats();
        
        ACHIEVEMENTS_LIST.forEach(achievement => {
            if (!state.achievements[achievement.id] && achievement.condition(stats)) {
                state.achievements[achievement.id] = {
                    unlocked: true,
                    unlockedAt: new Date().toISOString()
                };
                showAchievementPopup(achievement);
                saveToStorage();
            }
        });
    }

    function calculateStats() {
        const completedCount = state.tasks.filter(t => t.completed).length;
        const tagsCreated = state.tags.length;
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayEnd = new Date(today);
        todayEnd.setHours(23, 59, 59, 999);

        const todayTasks = state.tasks.filter(t => {
            if (!t.dueDate) return false;
            const dueDate = new Date(t.dueDate);
            return dueDate >= today && dueDate <= todayEnd;
        });
        const allDailyCompleted = todayTasks.length > 0 && todayTasks.every(t => t.completed);

        const earlyBird = state.tasks.some(t => {
            if (!t.completedAt) return false;
            const completedTime = new Date(t.completedAt);
            return completedTime.getHours() < 8;
        });

        const streak = calculateStreak();

        return { completedCount, tagsCreated, allDailyCompleted, earlyBird, streak };
    }

    function calculateStreak() {
        const completedDates = state.tasks
            .filter(t => t.completed && t.completedAt)
            .map(t => {
                const date = new Date(t.completedAt);
                date.setHours(0, 0, 0, 0);
                return date.getTime();
            });
        
        const uniqueDates = [...new Set(completedDates)].sort((a, b) => b - a);
        
        if (uniqueDates.length === 0) return 0;
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayTime = today.getTime();
        
        let streak = 0;
        let checkDate = todayTime;
        
        for (const date of uniqueDates) {
            if (date === checkDate) {
                streak++;
                checkDate -= 24 * 60 * 60 * 1000;
            } else if (date === checkDate - 24 * 60 * 60 * 1000) {
                streak++;
                checkDate = date - 24 * 60 * 60 * 1000;
            } else {
                break;
            }
        }
        
        return streak;
    }

    function showAchievementPopup(achievement) {
        const popup = document.getElementById('achievementPopup');
        document.getElementById('achievementIcon').textContent = achievement.icon;
        document.getElementById('achievementTitle').textContent = achievement.name;
        document.getElementById('achievementDesc').textContent = achievement.description;
        
        popup.classList.add('show');
        
        setTimeout(() => {
            popup.classList.remove('show');
        }, 4000);
    }

    function showCelebration() {
        const overlay = document.getElementById('celebrationOverlay');
        const container = document.getElementById('confettiContainer');
        
        container.innerHTML = '';
        const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899'];
        
        for (let i = 0; i < 100; i++) {
            const confetti = document.createElement('div');
            confetti.className = 'confetti';
            confetti.style.left = Math.random() * 100 + '%';
            confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            confetti.style.animationDelay = Math.random() * 2 + 's';
            confetti.style.transform = `rotate(${Math.random() * 360}deg)`;
            container.appendChild(confetti);
        }
        
        overlay.classList.add('show');
        showEncouragement('allComplete');
        
        setTimeout(() => {
            overlay.classList.remove('show');
        }, 5000);
    }

    function renderAchievements() {
        const grid = document.getElementById('achievementsGrid');
        
        grid.innerHTML = ACHIEVEMENTS_LIST.map(achievement => {
            const unlocked = state.achievements[achievement.id]?.unlocked;
            return `
                <div class="achievement-card ${unlocked ? 'unlocked' : 'locked'}">
                    <div class="achievement-icon">${achievement.icon}</div>
                    <div class="achievement-name">${escapeHtml(achievement.name)}</div>
                    <div class="achievement-desc">${escapeHtml(achievement.description)}</div>
                </div>
            `;
        }).join('');
    }

    function showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `<i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i> ${escapeHtml(message)}`;
        
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'toastIn 0.3s ease reverse';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    function exportToJson() {
        const data = {
            tasks: state.tasks,
            tags: state.tags,
            achievements: state.achievements,
            settings: state.settings,
            exportedAt: new Date().toISOString()
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `motimate-backup-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        
        showToast('数据已导出', 'success');
    }

    function importFromJson(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                
                if (data.tasks) state.tasks = data.tasks;
                if (data.tags) state.tags = data.tags;
                if (data.achievements) state.achievements = data.achievements;
                if (data.settings) state.settings = data.settings;
                
                saveToStorage();
                renderTasks();
                renderTagFilters();
                updateTagSelects();
                updateEnergyBar();
                applyTheme();
                
                showToast('数据导入成功', 'success');
            } catch (error) {
                showToast('导入失败：文件格式错误', 'error');
            }
        };
        reader.readAsText(file);
    }

    function exportToExcel() {
        const data = state.tasks.map(task => {
            const tag = state.tags.find(t => t.id === task.tagId);
            return {
                '任务内容': task.text,
                '状态': task.completed ? '已完成' : '未完成',
                '优先级': { high: '高', medium: '中', low: '低' }[task.priority],
                '标签': tag ? tag.name : '',
                '到期日期': task.dueDate ? new Date(task.dueDate).toLocaleDateString('zh-CN') : '',
                '创建时间': new Date(task.createdAt).toLocaleString('zh-CN'),
                '完成时间': task.completedAt ? new Date(task.completedAt).toLocaleString('zh-CN') : ''
            };
        });

        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, '任务列表');
        
        XLSX.writeFile(wb, `motimate-tasks-${new Date().toISOString().split('T')[0]}.xlsx`);
        showToast('Excel导出成功', 'success');
    }

    function clearAllData() {
        if (confirm('确定要清除所有数据吗？此操作不可恢复！')) {
            state = {
                tasks: [],
                tags: [],
                achievements: {},
                settings: { theme: 'light' },
                currentView: 'all',
                currentTagFilter: 'all',
                editingTaskId: null
            };
            saveToStorage();
            renderTasks();
            renderTagFilters();
            updateTagSelects();
            updateEnergyBar();
            applyTheme();
            showToast('所有数据已清除', 'success');
        }
    }

    function applyTheme() {
        document.documentElement.setAttribute('data-theme', state.settings.theme);
        const themeIcon = document.querySelector('#themeToggle i');
        themeIcon.className = `fas fa-${state.settings.theme === 'dark' ? 'sun' : 'moon'}`;
    }

    function toggleTheme() {
        state.settings.theme = state.settings.theme === 'light' ? 'dark' : 'light';
        saveToStorage();
        applyTheme();
    }

    function openModal(modalId) {
        document.getElementById(modalId).classList.add('show');
    }

    function closeModal(modalId) {
        document.getElementById(modalId).classList.remove('show');
    }

    function openEditModal(taskId) {
        const task = state.tasks.find(t => t.id === taskId);
        if (!task) return;
        
        state.editingTaskId = taskId;
        document.getElementById('editTaskText').value = task.text;
        document.getElementById('editPriority').value = task.priority;
        document.getElementById('editTag').value = task.tagId || '';
        document.getElementById('editDueDate').value = task.dueDate ? task.dueDate.split('T')[0] : '';
        
        openModal('editModal');
    }

    function openDatePicker(taskId, rect) {
        const task = state.tasks.find(t => t.id === taskId);
        if (!task) return;
        
        const existingPicker = document.querySelector('.date-picker-popup');
        if (existingPicker) {
            existingPicker.remove();
        }
        
        const picker = document.createElement('div');
        picker.className = 'date-picker-popup';
        picker.innerHTML = `
            <div class="date-picker-header">
                <button type="button" class="date-picker-nav" data-action="prev"><i class="fas fa-chevron-left"></i></button>
                <span class="date-picker-title"></span>
                <button type="button" class="date-picker-nav" data-action="next"><i class="fas fa-chevron-right"></i></button>
            </div>
            <div class="date-picker-weekdays">
                <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
            </div>
            <div class="date-picker-days"></div>
            <div class="date-picker-footer">
                <button type="button" class="date-picker-btn clear" data-action="clear">清除日期</button>
                <button type="button" class="date-picker-btn today" data-action="today">今天</button>
                <button type="button" class="date-picker-btn close" data-action="close">关闭</button>
            </div>
        `;
        
        document.body.appendChild(picker);
        
        if (rect) {
            const pickerWidth = 280;
            const pickerHeight = 320;
            let left = rect.left;
            let top = rect.bottom + 8;
            
            if (left + pickerWidth > window.innerWidth) {
                left = window.innerWidth - pickerWidth - 16;
            }
            
            if (top + pickerHeight > window.innerHeight) {
                top = rect.top - pickerHeight - 8;
            }
            
            left = Math.max(16, left);
            top = Math.max(16, top);
            
            picker.style.left = `${left}px`;
            picker.style.top = `${top}px`;
        } else {
            picker.style.left = '50%';
            picker.style.top = '50%';
            picker.style.transform = 'translate(-50%, -50%)';
        }
        
        let currentDate = task.dueDate ? new Date(task.dueDate) : new Date();
        let selectedDate = task.dueDate ? new Date(task.dueDate) : null;
        let currentYear = currentDate.getFullYear();
        let currentMonth = currentDate.getMonth();
        
        function renderCalendar() {
            const title = picker.querySelector('.date-picker-title');
            title.textContent = `${currentYear}年${currentMonth + 1}月`;
            
            const daysContainer = picker.querySelector('.date-picker-days');
            const firstDay = new Date(currentYear, currentMonth, 1);
            const lastDay = new Date(currentYear, currentMonth + 1, 0);
            const startDay = firstDay.getDay();
            const totalDays = lastDay.getDate();
            
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            
            let html = '';
            
            for (let i = 0; i < startDay; i++) {
                html += '<span class="date-picker-day empty"></span>';
            }
            
            for (let day = 1; day <= totalDays; day++) {
                const date = new Date(currentYear, currentMonth, day);
                const isToday = date.getTime() === today.getTime();
                const isSelected = selectedDate && 
                    date.getFullYear() === selectedDate.getFullYear() &&
                    date.getMonth() === selectedDate.getMonth() &&
                    date.getDate() === selectedDate.getDate();
                
                let classes = 'date-picker-day';
                if (isToday) classes += ' today';
                if (isSelected) classes += ' selected';
                
                html += `<span class="${classes}" data-date="${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}">${day}</span>`;
            }
            
            daysContainer.innerHTML = html;
        }
        
        renderCalendar();
        
        picker.addEventListener('click', (e) => {
            const action = e.target.closest('[data-action]')?.dataset.action;
            const dayElement = e.target.closest('.date-picker-day:not(.empty)');
            
            if (action === 'prev') {
                currentMonth--;
                if (currentMonth < 0) {
                    currentMonth = 11;
                    currentYear--;
                }
                renderCalendar();
            } else if (action === 'next') {
                currentMonth++;
                if (currentMonth > 11) {
                    currentMonth = 0;
                    currentYear++;
                }
                renderCalendar();
            } else if (action === 'clear') {
                updateTask(taskId, { dueDate: null });
                picker.remove();
                showToast('已清除到期日期', 'success');
            } else if (action === 'today') {
                const today = new Date();
                today.setHours(23, 59, 59, 999);
                updateTask(taskId, { dueDate: today.toISOString() });
                picker.remove();
                showToast('已设置为今天', 'success');
            } else if (action === 'close') {
                picker.remove();
            } else if (dayElement) {
                const dateStr = dayElement.dataset.date;
                const newDate = new Date(dateStr);
                newDate.setHours(23, 59, 59, 999);
                updateTask(taskId, { dueDate: newDate.toISOString() });
                picker.remove();
                showToast('到期日期已更新', 'success');
            }
        });
        
        setTimeout(() => {
            document.addEventListener('click', function closePicker(e) {
                if (!picker.contains(e.target) && !e.target.closest('.task-due')) {
                    picker.remove();
                    document.removeEventListener('click', closePicker);
                }
            });
        }, 100);
    }

    function saveEdit() {
        if (!state.editingTaskId) return;
        
        updateTask(state.editingTaskId, {
            text: document.getElementById('editTaskText').value,
            priority: document.getElementById('editPriority').value,
            tagId: document.getElementById('editTag').value || null,
            dueDate: document.getElementById('editDueDate').value ? new Date(document.getElementById('editDueDate').value).toISOString() : null
        });
        
        closeModal('editModal');
        state.editingTaskId = null;
        showToast('任务已更新', 'success');
    }

    function checkProcrastination() {
        const now = new Date();
        const soonThreshold = 60 * 60 * 1000;
        
        state.tasks.forEach(task => {
            if (task.completed || !task.dueDate) return;
            
            const dueDate = new Date(task.dueDate);
            const diff = dueDate - now;
            
            if (diff > 0 && diff < soonThreshold) {
                const taskElement = document.querySelector(`[data-task-id="${task.id}"]`);
                if (taskElement && !taskElement.classList.contains('notified')) {
                    taskElement.classList.add('notified');
                    showEncouragement('procrastinate');
                }
            }
        });
    }

    function initEventListeners() {
        document.getElementById('taskForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const input = document.getElementById('taskInput');
            const text = input.value.trim();
            
            if (!text) {
                showToast('请输入任务内容', 'error');
                return;
            }
            
            const priority = document.getElementById('prioritySelect').value;
            const tagId = document.getElementById('tagSelect').value || null;
            const dueDate = document.getElementById('dueDateInput').value ? new Date(document.getElementById('dueDateInput').value).toISOString() : null;
            
            addTask(text, priority, tagId, dueDate);
            input.value = '';
            document.getElementById('dueDateInput').value = '';
        });

        document.getElementById('taskList').addEventListener('click', (e) => {
            const taskItem = e.target.closest('.task-item');
            if (!taskItem) return;
            
            const taskId = taskItem.dataset.taskId;
            const action = e.target.closest('[data-action]')?.dataset.action;
            
            if (action === 'toggle') {
                toggleTask(taskId);
            } else if (action === 'edit') {
                openEditModal(taskId);
            } else if (action === 'delete') {
                if (confirm('确定要删除这个任务吗？')) {
                    deleteTask(taskId);
                }
            } else if (action === 'date') {
                const dateElement = e.target.closest('.task-due');
                if (dateElement) {
                    const rect = dateElement.getBoundingClientRect();
                    openDatePicker(dateElement.dataset.taskId, rect);
                }
            }
        });

        document.getElementById('taskList').addEventListener('dblclick', (e) => {
            const taskText = e.target.closest('.task-text');
            if (taskText) {
                const taskItem = taskText.closest('.task-item');
                openEditModal(taskItem.dataset.taskId);
            }
        });

        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.currentView = btn.dataset.view;
                renderTasks();
            });
        });

        document.getElementById('tagFilters').addEventListener('click', (e) => {
            const tagBtn = e.target.closest('.tag-filter-btn');
            if (!tagBtn) return;
            
            document.querySelectorAll('.tag-filter-btn').forEach(b => b.classList.remove('active'));
            tagBtn.classList.add('active');
            state.currentTagFilter = tagBtn.dataset.tag;
            renderTasks();
        });

        document.getElementById('createTagBtn').addEventListener('click', () => {
            openModal('tagModal');
        });

        document.getElementById('colorPicker').addEventListener('click', (e) => {
            const colorOption = e.target.closest('.color-option');
            if (!colorOption) return;
            
            document.querySelectorAll('.color-option').forEach(c => c.classList.remove('selected'));
            colorOption.classList.add('selected');
        });

        document.getElementById('saveTagBtn').addEventListener('click', () => {
            const name = document.getElementById('newTagName').value.trim();
            const color = document.querySelector('.color-option.selected').dataset.color;
            
            if (!name) {
                showToast('请输入标签名称', 'error');
                return;
            }
            
            const tag = addTag(name, color);
            if (tag) {
                closeModal('tagModal');
                document.getElementById('newTagName').value = '';
                showToast('标签创建成功', 'success');
            }
        });

        document.getElementById('saveEditBtn').addEventListener('click', saveEdit);

        document.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', () => {
                const modal = btn.closest('.modal');
                closeModal(modal.id);
            });
        });

        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    closeModal(modal.id);
                }
            });
        });

        document.getElementById('clearCompletedBtn').addEventListener('click', clearCompletedTasks);

        document.getElementById('themeToggle').addEventListener('click', toggleTheme);

        document.getElementById('settingsBtn').addEventListener('click', () => {
            openModal('settingsModal');
        });

        document.getElementById('exportJsonBtn').addEventListener('click', exportToJson);

        document.getElementById('importJsonBtn').addEventListener('click', () => {
            document.getElementById('importFile').click();
        });

        document.getElementById('importFile').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                importFromJson(file);
                e.target.value = '';
            }
        });

        document.getElementById('exportExcelBtn').addEventListener('click', exportToExcel);

        document.getElementById('clearAllDataBtn').addEventListener('click', clearAllData);

        document.getElementById('viewAchievementsBtn').addEventListener('click', () => {
            closeModal('settingsModal');
            renderAchievements();
            document.getElementById('achievementsSection').classList.add('show');
        });

        document.getElementById('closeAchievements').addEventListener('click', () => {
            document.getElementById('achievementsSection').classList.remove('show');
        });

        document.getElementById('celebrationOverlay').addEventListener('click', () => {
            document.getElementById('celebrationOverlay').classList.remove('show');
        });

        setInterval(checkProcrastination, 60000);
    }

    function init() {
        loadFromStorage();
        applyTheme();
        renderTagFilters();
        updateTagSelects();
        renderTasks();
        updateEnergyBar();
        initEventListeners();
        
        console.log('MotiMate initialized successfully!');
    }

    return { init };
})();

document.addEventListener('DOMContentLoaded', () => {
    MotiMate.init();
});
