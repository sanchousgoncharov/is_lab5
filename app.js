document.addEventListener('DOMContentLoaded', function() {
    // Элементы интерфейса
    const factsFileInput = document.getElementById('factsFile');
    const rulesFileInput = document.getElementById('rulesFile');
    const loadFilesBtn = document.getElementById('loadFilesBtn');
    const goalInput = document.getElementById('goalInput');
    const addGoalBtn = document.getElementById('addGoalBtn');
    const goalsList = document.getElementById('goalsList');
    const goalsCount = document.getElementById('goalsCount');
    const forwardBtn = document.getElementById('forwardBtn');
    const backwardBtn = document.getElementById('backwardBtn');
    const useBasicFacts = document.getElementById('useBasicFacts');

    let systemLoaded = false;

    // Загрузка данных из файлов
    loadFilesBtn.addEventListener('click', async function() {
        const factsFile = factsFileInput.files[0];
        const rulesFile = rulesFileInput.files[0];

        if (!factsFile || !rulesFile) {
            productionSystem.addToOutput('❌ Пожалуйста, выберите оба файла', 'error');
            return;
        }

        try {
            // Чтение файла фактов
            const factsText = await readFile(factsFile);
            productionSystem.loadFactsFromText(factsText);
            productionSystem.addToOutput(`✅ Загружено фактов: ${Object.keys(productionSystem.facts).length}`);

            // Чтение файла правил
            const rulesText = await readFile(rulesFile);
            productionSystem.loadRulesFromText(rulesText);
            productionSystem.addToOutput(`✅ Загружено правил: ${productionSystem.rules.length}`);

            // Инициализация системы
            productionSystem.initialize();
            systemLoaded = true;
            
            // Активируем кнопки
            forwardBtn.disabled = false;
            backwardBtn.disabled = false;
            
            productionSystem.addToOutput('✅ Система успешно инициализирована');
            productionSystem.addToOutput('Готово! Теперь можно добавлять цели.');
            
        } catch (error) {
            productionSystem.addToOutput(`❌ Ошибка загрузки: ${error.message}`, 'error');
        }
    });

    // Функция чтения файла
    function readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = function(e) {
                resolve(e.target.result);
            };
            reader.onerror = function(e) {
                reject(new Error('Ошибка чтения файла'));
            };
            reader.readAsText(file);
        });
    }

    // Добавление цели
    addGoalBtn.addEventListener('click', function() {
        if (!systemLoaded) {
            productionSystem.addToOutput('❌ Сначала загрузите данные системы', 'error');
            return;
        }
        
        const goalId = goalInput.value.trim().toLowerCase();
        if (goalId) {
            if (productionSystem.addGoal(goalId)) {
                goalInput.value = '';
                updateGoalsDisplay();
            }
        }
    });

    // Enter для добавления цели
    goalInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            addGoalBtn.click();
        }
    });

    // Прямой вывод
    forwardBtn.addEventListener('click', function() {
        if (!systemLoaded) {
            productionSystem.addToOutput('❌ Сначала загрузите данные системы', 'error');
            return;
        }
        productionSystem.forwardChaining();
    });

    // Обратный вывод
    backwardBtn.addEventListener('click', function() {
        if (!systemLoaded) {
            productionSystem.addToOutput('❌ Сначала загрузите данные системы', 'error');
            return;
        }
        const useBasic = useBasicFacts.checked;
        productionSystem.backwardChaining(useBasic);
    });

    // Обновление отображения целей
    function updateGoalsDisplay() {
        goalsList.innerHTML = '';
        const goals = productionSystem.getGoalsArray();
        
        goals.forEach(goalId => {
            const fact = productionSystem.facts[goalId];
            const goalItem = document.createElement('div');
            goalItem.className = 'goal-item';
            goalItem.innerHTML = `
                ${goalId}: ${fact?.description || '???'}
                <button class="remove-goal" data-goal="${goalId}">×</button>
            `;
            goalsList.appendChild(goalItem);
        });

        goalsCount.textContent = goals.length;

        // Обработчики для кнопок удаления
        document.querySelectorAll('.remove-goal').forEach(btn => {
            btn.addEventListener('click', function() {
                const goalId = this.getAttribute('data-goal');
                productionSystem.removeGoal(goalId);
                updateGoalsDisplay();
            });
        });
    }

    // Вывод начального сообщения
    productionSystem.addToOutput('=== ПРОДУКЦИОННАЯ СИСТЕМА ===', 'title');
    productionSystem.addToOutput('Для начала работы:');
    productionSystem.addToOutput('1. Загрузите файлы facts.txt и rules.txt');
    productionSystem.addToOutput('   или используйте тестовые данные');
    productionSystem.addToOutput('2. Добавьте цели (например: f101)');
    productionSystem.addToOutput('3. Выберите тип вывода');
});