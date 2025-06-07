document.addEventListener('DOMContentLoaded', () => {
    const addItemForm = document.getElementById('add-item-form');
    const inventoryList = document.getElementById('inventory-list');
    const itemNameInput = document.getElementById('item-name');
    const itemQuantityInput = document.getElementById('item-quantity');
    const itemDescriptionInput = document.getElementById('item-description');

    // Load items from local storage
    loadItems();

    addItemForm.addEventListener('submit', (event) => {
        event.preventDefault(); // Prevent page reload

        const itemName = itemNameInput.value.trim();
        const itemQuantity = parseInt(itemQuantityInput.value);
        const itemDescription = itemDescriptionInput.value.trim();

        if (itemName === '' || isNaN(itemQuantity) || itemQuantity <= 0) {
            alert('Please enter valid item name and quantity.');
            return;
        }

        const item = {
            id: Date.now().toString(), // Unique ID for each item
            name: itemName,
            quantity: itemQuantity,
            description: itemDescription
        };

        addItemToDOM(item);
        saveItemToLocalStorage(item);

        // Clear form fields
        addItemForm.reset();
        itemNameInput.focus();
    });

    function addItemToDOM(item) {
        const li = document.createElement('li');
        li.setAttribute('data-id', item.id);

        const itemDetails = document.createElement('div');
        itemDetails.classList.add('item-details');
        itemDetails.innerHTML = `
            <strong>${item.name} (Quantity: ${item.quantity})</strong>
            <p>${item.description || 'No description'}</p>
        `;
        li.appendChild(itemDetails);

        // Placeholder for delete button (will be added in the next step)
        const deleteButton = document.createElement('button');
        deleteButton.classList.add('delete-btn');
        deleteButton.textContent = 'Delete';
        deleteButton.onclick = () => {
            deleteItem(item.id);
        };
        li.appendChild(deleteButton);

        inventoryList.appendChild(li);
    }

    function saveItemToLocalStorage(item) {
        const items = getItemsFromLocalStorage();
        items.push(item);
        localStorage.setItem('inventoryItems', JSON.stringify(items));
    }

    function getItemsFromLocalStorage() {
        const itemsJSON = localStorage.getItem('inventoryItems');
        return itemsJSON ? JSON.parse(itemsJSON) : [];
    }

    function loadItems() {
        const items = getItemsFromLocalStorage();
        items.forEach(item => addItemToDOM(item));
    }

    // Function to delete item (will be fully implemented in the next step)
    function deleteItem(itemId) {
        // Remove from DOM
        const itemElement = document.querySelector(`li[data-id='${itemId}']`);
        if (itemElement) {
            itemElement.remove();
        }

        // Remove from local storage
        let items = getItemsFromLocalStorage();
        items = items.filter(item => item.id !== itemId);
        localStorage.setItem('inventoryItems', JSON.stringify(items));
    }
});
