class ProductionSystem {
    constructor() {
        this.facts = {};
        this.rules = [];
        this.knownFacts = new Set();
        this.selectedGoals = new Set();
        this.output = [];
    }

    loadFactsFromText(text) {
        this.facts = {};
        const lines = text.split('\n');
        for (const line of lines) {
            if (line.trim() === '' || line.startsWith('#')) continue;
            const parts = line.split(';');
            if (parts.length >= 2) {
                const id = parts[0].trim();
                const description = parts[1].trim();
                let confidence = 1.0;
                if (parts.length >= 3) {
                    confidence = parseFloat(parts[2].trim()) || 1.0;
                }
                
                let level = 0;
                if (id.startsWith('f')) {
                    const num = parseInt(id.substring(1)) || 0;
                    level = Math.floor((num - 1) / 25) + 1;
                }
                
                this.facts[id] = {
                    id,
                    description,
                    confidence,
                    level,
                    isDerived: false,
                    derivedBy: null
                };
            }
        }
    }

    loadRulesFromText(text) {
        this.rules = [];
        const lines = text.split('\n');
        for (const line of lines) {
            if (line.trim() === '' || line.startsWith('#')) continue;
            const parts = line.split(';');
            if (parts.length >= 4) {
                const id = parts[0].trim();
                const premises = parts[1].trim().split(' ').map(p => p.trim());
                const conclusion = parts[2].trim();
                const description = parts[3].trim();
                let confidence = 1.0;
                if (parts.length >= 5) {
                    confidence = parseFloat(parts[4].trim()) || 1.0;
                }
                
                this.rules.push({
                    id,
                    premises,
                    conclusion,
                    description,
                    confidence
                });
            }
        }
    }

    initialize() {
        this.knownFacts.clear();
        
        for (let i = 1; i <= 25; i++) {
            const id = `f${i.toString().padStart(2, '0')}`;
            if (this.facts[id]) {
                this.knownFacts.add(id);
            }
        }
        this.addToOutput('Система инициализирована с базовыми фактами');
    }

    addGoal(goalId) {
        if (!this.facts[goalId]) {
            this.addToOutput(`Ошибка: факт ${goalId} не существует`, 'error');
            return false;
        }
        if (this.facts[goalId].level < 2) {
            this.addToOutput(`Предупреждение: ${goalId} - базовый ингредиент`, 'warning');
        }
        this.selectedGoals.add(goalId);
        this.addToOutput(`Добавлена цель: ${goalId} - ${this.facts[goalId].description}`);
        return true;
    }

    removeGoal(goalId) {
        this.selectedGoals.delete(goalId);
        this.addToOutput(`Удалена цель: ${goalId}`);
    }

    clearGoals() {
        this.selectedGoals.clear();
        this.addToOutput('Все цели очищены');
    }

    forwardChaining() {
        if (this.selectedGoals.size === 0) {
            this.addToOutput('Нет выбранных целей', 'error');
            return;
        }

        this.addToOutput('=== ПРЯМОЙ ВЫВОД ===', 'title');
        const goalsArray = Array.from(this.selectedGoals);
        
        let newFactsDerived = true;
        let iteration = 0;
        const derivedFacts = new Set(this.knownFacts);

        while (newFactsDerived && iteration < 100) {
            newFactsDerived = false;
            iteration++;
            this.addToOutput(`\nИтерация ${iteration}:`);

            for (const rule of this.rules) {
                // Проверяем, можно ли применить правило
                const allPremisesKnown = rule.premises.every(premise => 
                    derivedFacts.has(premise)
                );

                if (allPremisesKnown && !derivedFacts.has(rule.conclusion)) {
                    // Применяем правило
                    derivedFacts.add(rule.conclusion);
                    newFactsDerived = true;
                    
                    // Обновляем факт
                    if (this.facts[rule.conclusion]) {
                        this.facts[rule.conclusion].isDerived = true;
                        this.facts[rule.conclusion].derivedBy = rule;
                    }

                    this.addToOutput(`Применено: ${rule.id}: ${rule.description}`, 'success');
                    this.addToOutput(`  Выведен: ${rule.conclusion} - ${this.facts[rule.conclusion]?.description || '???'}`);

                    // Проверяем, является ли это целью
                    if (goalsArray.includes(rule.conclusion)) {
                        this.addToOutput(`  ✓ ЦЕЛЬ ДОСТИГНУТА: ${rule.conclusion}`, 'success');
                    }
                }
            }

            if (!newFactsDerived) {
                this.addToOutput('  Новых фактов не выведено');
            }
        }

        this.knownFacts = derivedFacts;
        this.addToOutput(`\n=== РЕЗУЛЬТАТЫ ===`, 'title');
        this.addToOutput(`Всего фактов: ${this.knownFacts.size}`);
        
        goalsArray.forEach(goal => {
            const achieved = this.knownFacts.has(goal);
            this.addToOutput(`${achieved ? '✓' : '✗'} ${goal}: ${this.facts[goal].description} - ${achieved ? 'ДОСТИГНУТА' : 'НЕ ДОСТИГНУТА'}`);
        });
    }

    backwardChaining(useBasicFacts = false) {
        if (this.selectedGoals.size === 0) {
            this.addToOutput('Нет выбранных целей', 'error');
            return;
        }

        this.addToOutput('=== ОБРАТНЫЙ ВЫВОД (без рекурсии) ===', 'title');
        if (useBasicFacts) {
            this.addToOutput('(только базовые факты)');
        }

        const goalsArray = Array.from(this.selectedGoals);
            
        goalsArray.forEach(goal => {
            this.addToOutput(`\nЦель: ${goal} - ${this.facts[goal]?.description || '???'}`);
                
            const proofTree = this.buildProofTreeWithStack(goal, useBasicFacts);
                
            if (proofTree.proven) {
                this.addToOutput(`✓ ДОКАЗАНО`, 'success');
                this.printProofTree(proofTree);
            } else {
                this.addToOutput(`✗ НЕ ДОКАЗАНО`, 'error');
            }
        });
    }

    buildProofTreeWithStack(goalFactId, useBasicFacts) {
        const rootNode = {
            factId: goalFactId,
            proven: false,
            rule: null,
            children: [],
            alreadyKnown: false,
            depth: 0
        };
        
        const stack = [{node: rootNode, parent: null, ruleIndex: 0, childIndex: 0}];
        
        while (stack.length > 0) {
            const current = stack[stack.length - 1];
            const currentNode = current.node;
            
            if (currentNode.proven) {
                stack.pop();
                continue;
            }
            
            if (currentNode.depth > 15) {
                currentNode.proven = false;
                stack.pop();
                continue;
            }
            
            // Проверяем, является ли факт аксиомой
            if (this.isBasicOrKnownFact(currentNode.factId, useBasicFacts)) {
                currentNode.proven = true;
                currentNode.alreadyKnown = true;
                
                // Если есть родитель, проверяем, все ли его дети доказаны
                if (current.parent) {
                    this.checkParentProof(current.parent);
                }
                
                stack.pop();
                continue;
            }
            
            const applicableRules = this.rules.filter(rule => rule.conclusion === currentNode.factId);
            
            // Если нет правил и не аксиома - не доказано
            if (applicableRules.length === 0) {
                currentNode.proven = false;
                stack.pop();
                continue;
            }
            
            if (current.ruleIndex === 0 && current.childIndex === 0) {
                const rule = applicableRules[0];
                currentNode.rule = rule;
                
                if (this.hasCycle(currentNode, stack)) {
                    currentNode.proven = false;
                    currentNode.cyclic = true;
                    stack.pop();
                    continue;
                }
                
                // Создаем дочерние узлы
                for (const premise of rule.premises) {
                    const childNode = {
                        factId: premise,
                        proven: false,
                        rule: null,
                        children: [],
                        alreadyKnown: false,
                        depth: currentNode.depth + 1
                    };
                    currentNode.children.push(childNode);
                    
                    stack.push({
                        node: childNode,
                        parent: currentNode,
                        ruleIndex: 0,
                        childIndex: 0
                    });
                }
                
                current.ruleIndex = 1;
            } else {
                const allChildrenProven = currentNode.children.every(child => child.proven);
                
                if (allChildrenProven) {
                    currentNode.proven = true;
                    
                    if (current.parent) {
                        this.checkParentProof(current.parent);
                    }
                } else {
                    currentNode.proven = false;
                }
                
                stack.pop();
            }
        }
        
        return rootNode;
    }
    
    checkParentProof(parentNode) {
        if (!parentNode || !parentNode.rule) return;
        
        const allChildrenProven = parentNode.children.every(child => child.proven);
        if (allChildrenProven) {
            parentNode.proven = true;
        }
    }
    
    // Проверка на циклы
    hasCycle(node, stack) {
        // Ищем тот же factId в стеке (кроме последнего элемента)
        for (let i = 0; i < stack.length - 1; i++) {
            if (stack[i].node.factId === node.factId) {
                return true;
            }
        }
        return false;
    }
    
    isBasicOrKnownFact(factId, useBasicFacts) {
        const isBasic = () => {
            if (!factId.startsWith('f')) return false;
            const numStr = factId.substring(1);
            const num = parseInt(numStr);
            return !isNaN(num) && num >= 1 && num <= 25;
        };
        
        if (useBasicFacts) {
            return isBasic();
        } else {
            const fact = this.facts[factId];
            const isKnownNotDerived = this.knownFacts.has(factId) && 
                                    fact && !fact.isDerived;
            
            return isBasic() || isKnownNotDerived;
        }
    }

    printProofTree(node, indent = '') {
        if (!node || !node.factId) return;
        
        const fact = this.facts[node.factId];
        if (!fact) {
            this.addToOutput(`${indent}? ${node.factId}: факт не найден`, 'error');
            return;
        }
        
        const status = node.proven ? '✓' : '✗';
        const type = node.alreadyKnown ? '[исходный]' : node.rule ? '[выведен]' : '[не доказан]';
        const cyclicMark = node.cyclic ? ' [ЦИКЛ]' : '';
        
        this.addToOutput(`${indent}${status} ${node.factId}: ${fact.description} ${type}${cyclicMark}`);
        
        if (node.rule) {
            this.addToOutput(`${indent}  ├─ Правило: ${node.rule.id}`, 'info');
            this.addToOutput(`${indent}  └─ ${node.rule.description}`, 'info');
            
            if (node.children && node.children.length > 0) {
                this.addToOutput(`${indent}  Для доказательства требуется:`, 'info');
                node.children.forEach((child) => {
                    this.printProofTree(child, indent + '    ');
                });
            }
        }
    }

    showAllRules() {
        this.addToOutput('=== ВСЕ ПРАВИЛА ===', 'title');
        
        const rulesByLevel = {};
        this.rules.forEach(rule => {
            const conclusion = this.facts[rule.conclusion];
            const level = conclusion ? conclusion.level : 0;
            
            if (!rulesByLevel[level]) {
                rulesByLevel[level] = [];
            }
            rulesByLevel[level].push(rule);
        });
        
        Object.keys(rulesByLevel).sort((a, b) => a - b).forEach(level => {
            this.addToOutput(`\nУровень ${level}:`);
            rulesByLevel[level].forEach(rule => {
                const conclusionDesc = this.facts[rule.conclusion]?.description || rule.conclusion;
                this.addToOutput(`  ${rule.id}: ЕСЛИ ${rule.premises.join(' И ')} ТО ${rule.conclusion}`);
                this.addToOutput(`      ${rule.description} → ${conclusionDesc}`);
            });
        });
        
        this.addToOutput(`\nВсего правил: ${this.rules.length}`);
    }

    showAllFacts() {
        this.addToOutput('=== ВСЕ ФАКТЫ ===', 'title');
        
        const factsByLevel = {};
        Object.values(this.facts).forEach(fact => {
            if (!factsByLevel[fact.level]) {
                factsByLevel[fact.level] = [];
            }
            factsByLevel[fact.level].push(fact);
        });
        
        Object.keys(factsByLevel).sort((a, b) => a - b).forEach(level => {
            this.addToOutput(`\nУровень ${level} (${factsByLevel[level].length} фактов):`);
            factsByLevel[level].forEach(fact => {
                const derived = fact.isDerived ? '[выведен]' : '[исходный]';
                const confidence = fact.confidence !== 1.0 ? ` (уверенность: ${fact.confidence})` : '';
                this.addToOutput(`  ${fact.id}: ${fact.description} ${derived}${confidence}`);
            });
        });
        
        this.addToOutput(`\nВсего фактов: ${Object.keys(this.facts).length}`);
        this.addToOutput(`Уровней: ${Object.keys(factsByLevel).length}`);
    }

    showKnownFacts() {
        this.addToOutput('=== ИЗВЕСТНЫЕ ФАКТЫ ===', 'title');
        
        if (this.knownFacts.size === 0) {
            this.addToOutput('Нет известных фактов');
            return;
        }
        
        const knownFactsByLevel = {};
        Array.from(this.knownFacts).forEach(factId => {
            const fact = this.facts[factId];
            if (fact) {
                if (!knownFactsByLevel[fact.level]) {
                    knownFactsByLevel[fact.level] = [];
                }
                knownFactsByLevel[fact.level].push(fact);
            }
        });

        Object.keys(knownFactsByLevel).sort((a, b) => a - b).forEach(level => {
            this.addToOutput(`\nУровень ${level} (${knownFactsByLevel[level].length} фактов):`);
            knownFactsByLevel[level].forEach(fact => {
                const derived = fact.isDerived ? '[выведен]' : '[исходный]';
                this.addToOutput(`  ${fact.id}: ${fact.description} ${derived}`);
            });
        });
        
        this.addToOutput(`\nВсего известных: ${this.knownFacts.size}`);
    }

    addToOutput(text, type = 'normal') {
        this.output.push({ text, type });
        this.updateDisplay();
    }

    clearOutput() {
        this.output = [];
        this.updateDisplay();
    }

    updateDisplay() {
        const outputElement = document.getElementById('outputText');
        if (!outputElement) return;

        outputElement.innerHTML = this.output.map(item => {
            const cls = item.type === 'error' ? 'error' :
                       item.type === 'success' ? 'success' :
                       item.type === 'warning' ? 'warning' :
                       item.type === 'info' ? 'info' :
                       item.type === 'title' ? 'title' : '';
            return `<div class="${cls}">${item.text}</div>`;
        }).join('');
        
        outputElement.scrollTop = outputElement.scrollHeight;
    }

    getGoalsCount() {
        return this.selectedGoals.size;
    }

    getGoalsArray() {
        return Array.from(this.selectedGoals);
    }
}

const productionSystem = new ProductionSystem();