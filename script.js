// Configuração do Firebase
const firebaseConfig = {
  apiKey: "AIzaSyCjYuvSdhsgAeS5_QLER7g5HQXYFndpC5E",
  authDomain: "meus-jogos-d4d9a.firebaseapp.com",
  projectId: "meus-jogos-d4d9a",
  storageBucket: "meus-jogos-d4d9a.firebasestorage.app",
  messagingSenderId: "183899321961",
  appId: "1:183899321961:web:073c4a95683d10a7f7d4f8",
  measurementId: "G-8MTC5ZLTC0"
};

// Inicializar Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore(); // Usando Firestore

// Estado da aplicação
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();
let items = {
    contas: [],
    debitos: []
};
let unsubscribe = null; // Para o listener do Firebase

// Elementos DOM
const contasContainer = document.getElementById('contasContainer');
const debitosContainer = document.getElementById('debitosContainer');
const totalContasEl = document.getElementById('totalContas');
const totalDebitosEl = document.getElementById('totalDebitos');
const saldoFinal = document.getElementById('saldoFinal');
const devendo = document.getElementById('devendo');
const monthSelect = document.getElementById('monthSelect');
const modal = document.getElementById('modal');
const modalTitle = document.getElementById('modalTitle');
const itemForm = document.getElementById('itemForm');

// Nomes dos meses em português
const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

// Inicialização
async function init() {
    populateMonthSelector();
    monthSelect.value = `${currentYear}-${currentMonth}`;
    setupFirebaseListener();
    setupEventListeners();
}

// Configurar listener do Firebase em tempo real
function setupFirebaseListener() {
    const monthKey = `${currentYear}_${currentMonth}`;
    
    // Remover listener anterior se existir
    if (unsubscribe) {
        unsubscribe();
    }
    
    // Escutar mudanças no documento do mês atual
    unsubscribe = db.collection('contas').doc(monthKey)
        .onSnapshot((doc) => {
            if (doc.exists) {
                items = doc.data();
                // Garantir que as arrays existam
                if (!items.contas) items.contas = [];
                if (!items.debitos) items.debitos = [];
            } else {
                items = { contas: [], debitos: [] };
            }
            renderAll();
        }, (error) => {
            console.error('Erro no Firebase:', error);
            alert('Erro ao carregar dados do Firebase!');
        });
}

// Salvar no Firebase
async function saveToFirebase() {
    const monthKey = `${currentYear}_${currentMonth}`;
    
    try {
        await db.collection('contas').doc(monthKey).set({
            contas: items.contas,
            debitos: items.debitos,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        console.log('Dados salvos no Firebase com sucesso!');
    } catch (error) {
        console.error('Erro ao salvar no Firebase:', error);
        alert('Erro ao salvar dados no Firebase!');
    }
}

// Preencher seletor de meses com anos
function populateMonthSelector() {
    monthSelect.innerHTML = '';
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    
    for (let year = currentYear - 1; year <= currentYear + 1; year++) {
        for (let month = 0; month < 12; month++) {
            if (year === currentYear - 1 && month < currentDate.getMonth()) continue;
            if (year === currentYear + 1 && month > currentDate.getMonth()) continue;
            
            const option = document.createElement('option');
            const value = `${year}-${month}`;
            const label = `${monthNames[month]} ${year}`;
            option.value = value;
            option.textContent = label;
            monthSelect.appendChild(option);
        }
    }
}

// Renderização
function renderAll() {
    renderContas();
    renderDebitos();
    calculateTotals();
}

function renderContas() {
    if (!contasContainer) return;
    contasContainer.innerHTML = '';
    items.contas.forEach(conta => {
        contasContainer.appendChild(createCard(conta, 'conta'));
    });
}

function renderDebitos() {
    if (!debitosContainer) return;
    debitosContainer.innerHTML = '';
    items.debitos.forEach(debito => {
        debitosContainer.appendChild(createCard(debito, 'debito'));
    });
}

function createCard(item, type) {
    const card = document.createElement('div');
    card.className = `card ${type}`;
    card.dataset.id = item.id;
    
    const typeForFunction = type === 'conta' ? 'conta' : 'debito';
    const dia = item.day ? `Dia ${item.day}` : 'Dia não definido';
    
    card.innerHTML = `
        <div class="card-info">
            <h4>${item.name}</h4>
            <p>📅 ${dia}</p>
        </div>
        <div class="card-value">
            R$ ${formatCurrency(item.value)}
        </div>
        <div class="card-actions">
            <button class="btn-edit" onclick="editItem('${item.id}', '${typeForFunction}')">✏️ Editar</button>
            <button class="btn-delete" onclick="deleteItem('${item.id}', '${typeForFunction}')">🗑️ Excluir</button>
        </div>
    `;
    
    return card;
}

// Funções de cálculo
function calculateTotals() {
    const totalContas = items.contas.reduce((sum, item) => sum + (parseFloat(item.value) || 0), 0);
    const totalDebitos = items.debitos.reduce((sum, item) => sum + (parseFloat(item.value) || 0), 0);
    const diferenca = totalContas - totalDebitos;
    
    if (totalContasEl) totalContasEl.textContent = `R$ ${formatCurrency(totalContas)}`;
    if (totalDebitosEl) totalDebitosEl.textContent = `R$ ${formatCurrency(totalDebitos)}`;
    
    if (saldoFinal) {
        if (diferenca >= 0) {
            saldoFinal.textContent = `R$ ${formatCurrency(diferenca)}`;
            if (devendo) devendo.textContent = 'R$ 0,00';
        } else {
            saldoFinal.textContent = 'R$ 0,00';
            if (devendo) devendo.textContent = `R$ ${formatCurrency(Math.abs(diferenca))}`;
        }
    }
}

function formatCurrency(value) {
    return value.toFixed(2).replace('.', ',');
}

// CRUD Operations
async function addItem(type, name, value, day) {
    if (type !== 'contas' && type !== 'debitos') {
        console.error('Tipo inválido:', type);
        alert('Erro: Tipo de item inválido!');
        return;
    }
    
    if (!items[type]) {
        items[type] = [];
    }
    
    // Validar dia
    const dia = parseInt(day);
    if (isNaN(dia) || dia < 1 || dia > 31) {
        alert('Por favor, digite um dia válido entre 1 e 31!');
        return;
    }
    
    const newItem = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        name: name.toUpperCase().trim(),
        value: parseFloat(value),
        day: dia,
        date: new Date().toISOString()
    };
    
    items[type].push(newItem);
    await saveToFirebase(); // Salvar no Firebase
    // Não precisa chamar renderAll() porque o listener vai atualizar automaticamente
}

async function updateItem(id, type, name, value, day) {
    if (type !== 'contas' && type !== 'debitos') {
        console.error('Tipo inválido:', type);
        alert('Erro: Tipo de item inválido!');
        return;
    }
    
    if (!items[type]) {
        items[type] = [];
    }
    
    // Validar dia
    const dia = parseInt(day);
    if (isNaN(dia) || dia < 1 || dia > 31) {
        alert('Por favor, digite um dia válido entre 1 e 31!');
        return;
    }
    
    const index = items[type].findIndex(i => i.id === id);
    if (index !== -1) {
        items[type][index] = {
            ...items[type][index],
            name: name.toUpperCase().trim(),
            value: parseFloat(value),
            day: dia
        };
        await saveToFirebase(); // Salvar no Firebase
    } else {
        alert('Item não encontrado!');
    }
}

// Funções globais
window.editItem = function(id, type) {
    console.log('Editando:', id, type);
    
    if (type !== 'conta' && type !== 'debito') {
        console.error('Tipo inválido:', type);
        return;
    }
    
    const itemType = type === 'conta' ? 'contas' : 'debitos';
    
    const item = items[itemType].find(i => i.id === id);
    if (item) {
        document.getElementById('itemId').value = item.id;
        document.getElementById('itemType').value = itemType;
        document.getElementById('itemName').value = item.name;
        document.getElementById('itemValue').value = item.value;
        document.getElementById('itemDay').value = item.day || '';
        
        modalTitle.textContent = `Editar ${type === 'conta' ? 'Conta' : 'Débito'}`;
        modal.style.display = 'flex';
    } else {
        console.error('Item não encontrado:', id);
        alert('Item não encontrado!');
    }
};

window.deleteItem = async function(id, type) {
    console.log('Excluindo:', id, type);
    
    if (type !== 'conta' && type !== 'debito') {
        console.error('Tipo inválido:', type);
        return;
    }
    
    const itemType = type === 'conta' ? 'contas' : 'debitos';
    
    if (confirm('Tem certeza que deseja excluir este item?')) {
        items[itemType] = items[itemType].filter(item => item.id !== id);
        await saveToFirebase(); // Salvar no Firebase
    }
};

// Modal functions
window.openModal = function(type) {
    console.log('Abrindo modal para:', type);
    
    if (type !== 'conta' && type !== 'debito') {
        console.error('Tipo inválido:', type);
        return;
    }
    
    const itemType = type === 'conta' ? 'contas' : 'debitos';
    
    document.getElementById('itemForm').reset();
    document.getElementById('itemId').value = '';
    document.getElementById('itemType').value = itemType;
    modalTitle.textContent = `Adicionar ${type === 'conta' ? 'Conta' : 'Débito'}`;
    modal.style.display = 'flex';
    
    setTimeout(() => {
        document.getElementById('itemName').focus();
    }, 100);
};

window.closeModal = function() {
    modal.style.display = 'none';
};

// NOVAS FUNÇÕES DE BACKUP/RESTORE (AGORA DO FIREBASE)
window.backupData = async function() {
    try {
        // Buscar todos os dados do Firebase
        const snapshot = await db.collection('contas').get();
        const allData = {};
        
        snapshot.forEach(doc => {
            allData[doc.id] = doc.data();
        });
        
        const dataStr = JSON.stringify(allData, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
        
        const exportFileDefaultName = `backup_firebase_${new Date().toISOString().slice(0,10)}.json`;
        
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
        
        alert('Backup do Firebase criado com sucesso!');
    } catch (error) {
        console.error('Erro ao fazer backup:', error);
        alert('Erro ao criar backup!');
    }
};

window.restoreData = function() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = e => {
        const file = e.target.files[0];
        const reader = new FileReader();
        
        reader.onload = async readerEvent => {
            try {
                const backupData = JSON.parse(readerEvent.target.result);
                
                if (confirm('Isso substituirá todos os dados no Firebase. Continuar?')) {
                    const batch = db.batch();
                    
                    // Para cada documento no backup
                    for (let key in backupData) {
                        if (backupData.hasOwnProperty(key)) {
                            const docRef = db.collection('contas').doc(key);
                            batch.set(docRef, backupData[key]);
                        }
                    }
                    
                    await batch.commit();
                    alert('Dados restaurados com sucesso no Firebase!');
                }
            } catch (error) {
                console.error('Erro ao restaurar:', error);
                alert('Erro ao restaurar backup. Arquivo inválido.');
            }
        };
        
        reader.readAsText(file);
    };
    
    input.click();
};

// Função para limpar localStorage (opcional)
window.clearLocalStorage = function() {
    if (confirm('Deseja remover todos os dados do localStorage?')) {
        localStorage.clear();
        alert('LocalStorage limpo! Agora os dados virão apenas do Firebase.');
    }
};

// Event Listeners
function setupEventListeners() {
    if (monthSelect) {
        monthSelect.addEventListener('change', (e) => {
            const [year, month] = e.target.value.split('-');
            currentYear = parseInt(year);
            currentMonth = parseInt(month);
            
            // Recriar listener para o novo mês
            setupFirebaseListener();
        });
    }
    
    if (itemForm) {
        itemForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const id = document.getElementById('itemId').value;
            const type = document.getElementById('itemType').value;
            const name = document.getElementById('itemName').value;
            const value = document.getElementById('itemValue').value;
            const day = document.getElementById('itemDay').value;
            
            if (!type) {
                alert('Erro: Tipo de item não definido!');
                return;
            }
            
            if (!name || !name.trim()) {
                alert('Preencha o nome do item!');
                return;
            }
            
            if (!value || parseFloat(value) <= 0) {
                alert('Preencha um valor válido maior que zero!');
                return;
            }
            
            if (!day) {
                alert('Preencha o dia de pagamento!');
                return;
            }
            
            const numericValue = parseFloat(value);
            const numericDay = parseInt(day);
            
            if (isNaN(numericValue) || numericValue <= 0) {
                alert('Valor inválido!');
                return;
            }
            
            if (isNaN(numericDay) || numericDay < 1 || numericDay > 31) {
                alert('Dia inválido! Digite um número entre 1 e 31.');
                return;
            }
            
            if (id) {
                updateItem(id, type, name, numericValue, numericDay);
            } else {
                addItem(type, name, numericValue, numericDay);
            }
            
            closeModal();
        });
    }
    
    window.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
    
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal && modal.style.display === 'flex') {
            closeModal();
        }
    });
    
    // Validar input do dia enquanto digita
    const dayInput = document.getElementById('itemDay');
    if (dayInput) {
        dayInput.addEventListener('input', function(e) {
            let value = e.target.value;
            // Remove qualquer coisa que não seja número
            value = value.replace(/\D/g, '');
            // Limita a 2 dígitos
            if (value.length > 2) {
                value = value.slice(0, 2);
            }
            // Limita entre 1 e 31
            if (value !== '') {
                let num = parseInt(value);
                if (num > 31) {
                    value = '31';
                } else if (num < 1) {
                    value = '1';
                }
            }
            e.target.value = value;
        });
    }
}

// Iniciar aplicação
document.addEventListener('DOMContentLoaded', init);