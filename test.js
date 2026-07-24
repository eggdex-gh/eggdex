// test.js
const Tesseract = require('tesseract.js');
const path = require('path');
const express = require('express');

const app = express();
const PORT = process.env.PORT || 5000;

// Serve static files from the node_modules directory
app.use('/node_modules', express.static(path.join(__dirname, 'node_modules')));

// Serve the tesseract-core.wasm file
app.use('/tesseract-core.wasm', express.static(path.join(__dirname, 'node_modules', 'tesseract.js-core', 'tesseract-core.wasm')));

// Define the path to the image
const imagePath = path.join(__dirname, 'uploads', 'test-image.PNG');
console.log('Image path:', imagePath);

// Perform OCR using Tesseract.js
Tesseract.recognize(
  imagePath,
  'eng', // Language
  {
    logger: info => console.log(info), // Log progress
    workerPath: path.join(__dirname, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js'), // Specify the worker path
    corePath: path.join(__dirname, 'node_modules', 'tesseract.js-core', 'tesseract-core.wasm') // Specify the core path
  }
)
.then(({ data: { text } }) => {
  console.log('Recognized Text:', text);
})
.catch(err => {
  console.error('Error during OCR processing:', err);
});

// Start the Express server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
