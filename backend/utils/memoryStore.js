// ============================
// SIMPLE MEMORY STORE
// ============================

const memory = {};
const contextStore = {};

// store per user (use user.id or token)
function getUserMemory(userId) {
  if (!memory[userId]) {
    memory[userId] = [];
  }
  return memory[userId];
}

function addToMemory(userId, role, content) {
  const userMemory = getUserMemory(userId);

  userMemory.push({ role, content });

  // keep last 10 messages only
  if (userMemory.length > 10) {
    userMemory.shift();
  }
}

function getUserContext(userId) {
  if (!contextStore[userId]) {
    contextStore[userId] = {
      selectedProduct: null
    };
  }
  return contextStore[userId];
}

function setSelectedProduct(userId, product) {
  const userContext = getUserContext(userId);
  userContext.selectedProduct = product || null;
}

function getSelectedProduct(userId) {
  const userContext = getUserContext(userId);
  return userContext.selectedProduct;
}

module.exports = {
  getUserMemory,
  addToMemory,
  getUserContext,
  setSelectedProduct,
  getSelectedProduct
};