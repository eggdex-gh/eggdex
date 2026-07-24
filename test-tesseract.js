const Tesseract = require('tesseract.js');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');

const originalImagePath = path.join(__dirname, 'uploads', 'test-image.PNG');
console.log('Original image path:', originalImagePath);

// Check if the image exists
if (!fs.existsSync(originalImagePath)) {
  console.error('Image file does not exist:', originalImagePath);
  process.exit(1);
}

// Check file size
const fileSizeInBytes = fs.statSync(originalImagePath).size;
console.log('Original image file size:', fileSizeInBytes, 'bytes');

if (fileSizeInBytes === 0) {
  console.error('Image file is empty.');
  process.exit(1);
}

// Use sharp to get image metadata
sharp(originalImagePath)
  .metadata()
  .then(metadata => {
    console.log('Original image metadata:', metadata);

    // Proceed to OCR if dimensions are valid
    if (metadata.width < 3 || metadata.height < 3) {
      console.error('Image dimensions too small for Tesseract processing.');
      process.exit(1);
    }

    // Define maximum dimensions
    const maxWidth = 1024;
    const maxHeight = 768;

    // Check if resizing is needed
    let needResize = false;
    if (metadata.width > maxWidth || metadata.height > maxHeight) {
      needResize = true;
    }

    // Set the processed image path
    const processedImagePath = path.join(__dirname, 'uploads', 'processed-image.png');

    // Start image processing
    let imagePipeline = sharp(originalImagePath);

    if (needResize) {
      console.log(`Resizing image to fit within ${maxWidth}x${maxHeight} pixels.`);
      imagePipeline = imagePipeline.resize({
        width: maxWidth,
        height: maxHeight,
        fit: 'inside', // Maintain aspect ratio
      });
    } else {
      console.log('Image size is within acceptable limits; no resizing needed.');
    }

    // Convert to PNG format (no EXIF manipulation needed)
    imagePipeline = imagePipeline.png();

    // Save the processed image
    imagePipeline
      .toFile(processedImagePath)
      .then(() => {
        console.log('Processed image saved at:', processedImagePath);

        // Use Tesseract.js to perform OCR on the processed image
        Tesseract.recognize(processedImagePath, 'eng', {
          logger: m => console.log(m)
        })
          .then(({ data: { text } }) => {
            console.log('OCR Text:', text);
          })
          .catch(err => {
            console.error('Tesseract.js Error:', err);
          });
      })
      .catch(err => {
        console.error('Error processing image with sharp:', err);
      });
  })
  .catch(err => {
    console.error('Error reading image metadata with sharp:', err);
  });
