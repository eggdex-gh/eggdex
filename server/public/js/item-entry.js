// public/js/item-entry.js

// Function to handle the image preview when a file is selected
$('#image').change(function () {
    var file = this.files[0];
    if (file) {
        var reader = new FileReader();

        // When the file is read successfully, display the image in the preview section
        reader.onload = function (e) {
            $('#imagePreview').attr('src', e.target.result);  // Set the src of the image preview
            $('#imagePreviewSection').show();  // Show the preview section with the "Nice pic!" header
            // Reset modal values when a new file is selected
            // $('#name').text('');
            // $('#price').text('');
            // $('#unitost').text('');
            // $('#count').text('');
            // $('#raw').text('');
        };

        // Read the image file as a data URL
        reader.readAsDataURL(file);
        
    } else {
        $('#imagePreviewSection').hide();  // Hide the preview section if no file is selected
    }
});

// Handle the form submission via AJAX
$('#imageForm').submit(function (e) {
    e.preventDefault();

    // TODO 
    // This does not reset the text fields and when a second uploaded image
    // is selected and analyze is run, the extracted info in the OCRportlet
    // still shows the data from the prior entry.

    // Reset OCR portlet values before submission
    // $('#name').val(''); // Reset name input
    // $('#price').val(''); // Reset price input
    // $('#unitCost').val(''); // Reset unit cost input
    // $('#count').val(''); // Reset count input
    // $('#raw').text(''); // Reset raw text display

    // Show the "Analyzing photo..." message
    $('#analyzingPortlet').show();

    // Create a FormData object and append the image file
    var formData = new FormData();
    formData.append('image', $('#image')[0].files[0]);

    // Send the form data via AJAX to the server
    $.ajax({
        // url: '/item-entry-ajax',
        url: '/item-entry',
        type: 'POST',
        data: formData,
        contentType: false,
        processData: false,
        success: function (response) {
            // Hide the "Analyzing photo..." message
            $('#analyzingPortlet').hide();

            // Update the OCR results with the returned data
            $('#name').val(response.name || 'Please Update');
            $('#price').val(response.price || 'Please Update');
            $('#count').val(response.count || 'Please Update');
            $('#unitCost').val(response.unitCost || 'Please Update');
            $('#raw').val(response.raw || 'Please Update');
            $('#modalDate').val(response.createdAt);

            // Show the OCR results section
            $('#ocrPortlet').show();
        },
        error: function (xhr, status, error) {
            console.error('Error during OCR processing:', error);
            // Hide the "Analyzing photo..." message in case of error
            $('#analyzingPortlet').hide();
        }
    });
});

$(document).ready(function() {
    $('#createNewEntry').on('click', function() {
        // Get values from input fields
        const name = $('#name').val();
        const price = $('#price').val();
        const unitCost = $('#unitCost').val();
        const count = $('#count').val();
        const raw = $('#raw').text();
        const createdAt = new Date().toISOString();
        const storeCode = $('#storeCode').val();
        const stateCode = $('#stateCode').val();
        const zipCode = $('#zipCode').val();
        const isCageFree = $('#isCageFree').val();
        const isOrganic = $('#isOrganic').val();
        const isFreeRange = $('#isFreeRange').val();
        const user = $('#user').val();
        const purchased = $('#purchased').val();
        
        // Check if any field still has the placeholder text
        if (name === "Please Update" || price === "Please Update" || unitCost === "Please Update" || count === "Please Update") {
            alert('Please update all fields before submitting.');
            return; // Prevent the modal from being shown
        }

        // Set the modal content
        $('#name').text(name);
        $('#price').text(price);
        $('#unitCost').text(unitCost);
        $('#count').text(count);
        $('#raw').text(raw);
        $('#modalDate').text(createdAt);
        $('#storeCode').text(storeCode);
        $('#stateCode').text(stateCode);
        $('#zipCode').text(zipCode);
        $('#isCageFree').is(':checked', isCageFree);
        $('#isOrganic').is(':checked', isOrganic);
        $('#isFreeRange').is(':checked', isFreeRange);
        $('#user').text(user);
        $('#purchased').text(purchased);
        // Show the modal
        $('#confirmationModal').show();
    });

    $('#finalSubmit').on('click', function() {
        console.log("Starting final submit"); // Log message to the console

        const itemData = {
            name: $('#name').text(),
            price: parseFloat($('#price').val()) || 0, // Convert to float, default to 0 if NaN
            unitCost: parseFloat($('#unitCost').val()) || 0, // Convert to float, default to 0 if NaN
            count: parseInt($('#count').val(), 10) || 0, // Convert to integer, default to 0 if NaN
            raw: $('#raw').text(),
            createdAt: $('#modalDate').text(),
            storeCode: $('#storeCode').text(),
            stateCode: $('#stateCode').text(),
            zipCode: $('#zipCode').text(),
            isCageFree: $('#isCageFree').is(':checked'), // Capture boolean value
            isOrganic: $('#isOrganic').is(':checked'), // Capture boolean value
            isFreeRange: $('#isFreeRange').is(':checked'), // Capture boolean value
            user: $('#user').text(),
            purchased: $('#purchased').is(':checked')
        };

        // console.log('Item Data:', itemData);

        $.ajax({
            // url: '/item-entry/submit',
            // url: '/submit-item',
            url: '/api/items',
            type: 'POST',
            contentType: 'application/json',
            data: JSON.stringify(itemData),
            success: function(response) {
                alert('Item successfully added to the database!');
                $('#name').val('');
                $('#price').val('');
                $('#unitCost').val('');
                $('#count').val('');
                $('#raw').text('');
                $('#modalDate').text('');
                $('#storeCode').text('');
                $('#stateCode').text('');
                $('#zipCode').text('');
                $('#isCageFree').text('');
                $('#isOrganic').text('');
                $('#isFreeRange').text('');
                $('#user').text('');
                $('#purchased').text('');
                $('#confirmationModal').hide(); // Hide the modal after submission
                setTimeout(function() {
                    location.reload(true); // This will refresh the entire page
                }, 100);            },
            error: function(xhr, status, error) {
                alert('Error adding item: ' + error);
            }
        });
    });

    $('#closeModal').on('click', function() {
        $('#confirmationModal').hide(); // Hide the modal without submitting
    });
});

