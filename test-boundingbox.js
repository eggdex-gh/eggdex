const Tesseract = require('tesseract.js');
const path = require('path');
const cheerio = require('cheerio');  // Import cheerio for HTML parsing

// Path to the image
const imagePath = path.join(__dirname, 'uploads', 'test-image.PNG');

// Function to extract the price from HOCR data
function extractPriceFromStrongTag(hocrData) {
  // Load the HOCR data into Cheerio to parse it as HTML
  const $ = cheerio.load(hocrData);
  
  // Regular expression to check if the content looks like a price
  const priceRegex = /\$?\d+(\.\d{2})?/;
  
  // Find all <strong> elements and iterate over them
  const strongTags = $('strong');
  let extractedPrice = null;

  strongTags.each((i, strong) => {
    const content = $(strong).text().trim();  // Get the text inside the <strong> tag
    
    // Check if the content matches the price format
    if (priceRegex.test(content)) {
      extractedPrice = content;  // Store the price if it matches
      return false;  // Break out of the loop once a price is found
    }
  });

  return extractedPrice; // Return the extracted price or null
}

// Perform OCR and request bounding box information
Tesseract.recognize(imagePath, 'eng', {
  tessedit_create_hocr: 1,  // Request HOCR output to get bounding boxes
  logger: m => console.log(m)  // Optional logger to show OCR progress
}).then(({ data: { hocr } }) => {
  console.log('HOCR Data:', hocr);

  // Extract price from the HOCR data using the Cheerio-based function
  const price = extractPriceFromStrongTag(hocr);
  console.log('Extracted Price:', price);

  // Parse the HOCR output and extract bounding box information
  const largestText = findLargestBoundingBox(hocr);
  console.log('Largest text detected:', largestText);
}).catch(err => {
  console.error('Error during OCR processing:', err);
});

// Helper function to find the largest bounding box
function findLargestBoundingBox(hocr) {
  const bboxRegex = /bbox (\d+) (\d+) (\d+) (\d+)/g;  // Regex to extract bbox info
  let largestBox = null;
  let largestArea = 0;
  let largestText = '';

  // Use a regex to find all bbox entries in the HOCR data
  let match;
  while ((match = bboxRegex.exec(hocr)) !== null) {
    const x1 = parseInt(match[1]);
    const y1 = parseInt(match[2]);
    const x2 = parseInt(match[3]);
    const y2 = parseInt(match[4]);

    // Calculate area of the bounding box
    const area = (x2 - x1) * (y2 - y1);

    // Find the largest bounding box by area
    if (area > largestArea) {
      largestArea = area;
      largestBox = match[0];  // Save the bbox info
    }
  }

  if (largestBox) {
    const textRegex = new RegExp(`title="[^"]* ${largestBox}[^"]*">([^<]+)`);
    const textMatch = textRegex.exec(hocr);
    if (textMatch) {
      largestText = textMatch[1];
    }
  }

  return largestText;
}

