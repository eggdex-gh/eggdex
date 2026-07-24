// app.js

const express = require('express');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const { MongoClient } = require('mongodb');
const path = require('path');
const multer = require('multer');
const Tesseract = require('tesseract.js');
const fs = require('fs');
const sharp = require('sharp');
const cors = require('cors');
const ItemModel = require('./models/item'); // Import the Item model
const Store = require('./models/stores'); // Import the Store model
const app = express();

// Logging
const logStream = fs.createWriteStream('/app.log', { flags: 'a' });
console.log = (message) => {
  logStream.write(`${message}\n`);
  process.stdout.write(`${message}\n`);
};

// MongoDB connection URI
const uri = 'mongodb://mongo:27017';
const dbName = 'eggdex';
const collectionName = 'items';

// Connect to MongoDB
let db;
MongoClient.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(client => {
        console.log('Connected to MongoDB');
        db = client.db(dbName);
    });

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');

// Connect to MongoDB
mongoose.connect('mongodb://mongo:27017/eggdex', {
    useNewUrlParser: true,
    useUnifiedTopology: true
    // tls: true,
    // tlsCAFile: '/etc/ssl/ca.pem', // Path to your CA file
    // tlsCertificateKeyFile: '/etc/ssl/mongo.pem', // Path to your certificate key file
    // tlsInsecure: true, // Allow self-signed certificates
    // tlsAllowInvalidCertificates: true // Allow self-signed certificates

}).then(() => {
    console.log('Connected to MongoDB');
}).catch(err => {
    console.error('Error connecting to MongoDB:', err);
});


async function insertItem(itemData) {
  const client = new MongoClient(uri, { useNewUrlParser: true, useUnifiedTopology: true });

  try {
      await client.connect();
      console.log('Connected to MongoDB');

      const db = client.db(dbName);
      const result = await db.collection(collectionName).insertOne(itemData);

      if (result.insertedCount === 1) {
          console.log('Item successfully added to the database!');
      } else {
          console.error('Failed to add item to the database.');
      }
  } catch (error) {
      console.error('Error adding item:', error);
  } finally {
      await client.close();
  }
}


// Set up storage for Multer
const storage = multer.diskStorage({
    destination: './uploads/',
    filename: function (req, file, cb) {
        cb(null, file.originalname);
    },
});
const upload = multer({ storage: storage });

// Routes

// Home Route
app.get('/', (req, res) => {
    console.log(`[${new Date().toISOString()}] Rendering home page`);
    res.render('home');
});

// Item Entry Route - GET
app.get('/item-entry', (req, res) => {
    console.log(`[${new Date().toISOString()}] Rendering item entry page`);
    res.render('item-entry', { extractedData: null, uploadSuccess: false });
});

// Item Entry Route - POST
app.post('/item-entry', upload.single('image'), (req, res) => {
    try {
        const imagePath = path.join(__dirname, 'uploads', req.file.originalname);
        console.log(`[${new Date().toISOString()}] Image uploaded: ${imagePath}`);

        // Check if image exists
        if (!fs.existsSync(imagePath)) {
            console.error(`[${new Date().toISOString()}] Image file does not exist: ${imagePath}`);
            return res.send('Image file not found.');
        }

        // Check file size
        const fileSizeInBytes = fs.statSync(imagePath).size;
        if (fileSizeInBytes === 0) {
            console.error(`[${new Date().toISOString()}] Uploaded image is empty: ${imagePath}`);
            return res.send('Uploaded image is empty.');
        }

        // Get image metadata
        sharp(imagePath)
            .metadata()
            .then((metadata) => {
                console.log('Image dimensions:', metadata.width, 'x', metadata.height);

                if (metadata.width < 3) {
                    console.error('Image width too small for Tesseract processing.');
                    return res.send('Uploaded image is too small for processing.');
                }

                // Proceed with OCR processing
                console.log(`[${new Date().toISOString()}] Starting OCR processing for image: ${imagePath}`);
                Tesseract.recognize(imagePath, 'eng', { logger: (m) => console.log(m) })
                    .then(({ data: { text } }) => {
                        console.log(`[${new Date().toISOString()}] OCR processing completed. Extracted text: ${text}`);

                        // Extract price, unit cost, and measure from the text
                        const extractedData = extractDataFromText(text);
                        console.log(`[${new Date().toISOString()}] Data extracted:`, extractedData);

                        res.render('item-entry', {
                            extractedData: extractedData,
                            uploadSuccess: true,
                        });
                    })
                    .catch((error) => {
                        console.error(`[${new Date().toISOString()}] Tesseract.js Error:`, error);
                        res.send('An error occurred during OCR processing.');
                    });
            })
            .catch((err) => {
                console.error(`[${new Date().toISOString()}] Error reading image metadata:`, err);
                res.send('Error reading image.');
            });
    } catch (error) {
        console.error(`[${new Date().toISOString()}] Error during image analysis:`, error);
        res.send('An error occurred while processing the image.');
    }
});

// Item Database Route
app.get('/item-database', async (req, res) => {
  try {
      const v1_items = await ItemModel.find(); // Fetch all items from the database
      res.render('item-database', { v1_items }); // Render the view with items
  } catch (error) {
      console.error('Error fetching items:', error);
      res.status(500).send('Error fetching items from the database.');
  }
});

// API endpoint to insert a new item
app.post('/api/items', async (req, res) => {
  try {
    console.log('Request Payload:', req.body); // Log the request payload
    const { name, price, size, unitCost, count, color, raw, createdAt, store, storeName, stateCode, zipCode, isCageFree, isOrganic, isFreeRange, isPastureRaised, user, purchased, brand, verifiedUser } = req.body;

    // Validate the data
    if (!name || !price || !unitCost || !count) {
      return res.status(400).send('All fields are required.');
    }

    const itemData = {
      name,
      price: Number(price),
      size,
      unitCost: Number(unitCost),
      count: Number(count),
      color,
      raw,
      storeName: store || storeName,
      stateCode,
      zipCode,
      isPastureRaised,
      isCageFree,
      isOrganic,
      isFreeRange,
      user,
      purchased,
      brand,
      verifiedUser,
      createdAt: createdAt || new Date().toISOString() // Use provided createdAt or set current date
    };

    // Insert the item into the database
    const result = await db.collection(collectionName).insertOne(itemData);
    if (result.insertedCount === 1) {
      res.status(201).send('Item successfully added to the database!');
    } else {
      res.status(500).send('Failed to add item to the database.');
    }
  } catch (error) {
    console.error('Error adding item:', error);
    res.status(500).send('Error adding item to the database.');
  }
});


// Item Live Graph Route (Placeholder)
app.get('/item-live-graph', (req, res) => {
    res.render('item-live-graph');
});

// AJAX Image Upload and OCR Route
app.post('/item-entry-ajax', upload.single('image'), (req, res) => {
    const imagePath = req.file.path;  // Path of the uploaded image
    console.log(`[${new Date().toISOString()}] AJAX Image uploaded: ${imagePath}`);

    // Perform OCR using Tesseract.js
    Tesseract.recognize(imagePath, 'eng', { logger: m => console.log(m) })
        .then(({ data: { text } }) => {
            console.log(`[${new Date().toISOString()}] OCR Text from AJAX: ${text}`);

            // Extract data from the OCR text
            const extractedData = extractDataFromText(text);
            console.log(`[${new Date().toISOString()}] Extracted Data from AJAX:`, extractedData);

            // Return the extracted data as a JSON response
            res.json(extractedData);
        })
        .catch(error => {
            console.error(`[${new Date().toISOString()}] Error during OCR (AJAX):`, error);
            res.status(500).send('OCR processing failed');
        });
});

// Helper function to extract data from text
function extractDataFromText(text) {
    const priceRegex = /\$?\s?(\d+(\.\d{2})?)/;
    const unitCostRegex = /unit\s?cost[:\-]?\s?\$?\s?(\d+(\.\d{2})?)/i;
    const measureRegex = /(\d+(\.\d+)?)\s?(oz|ml)/i;

    const priceMatch = text.match(priceRegex);
    const unitCostMatch = text.match(unitCostRegex);
    const measureMatch = text.match(measureRegex);

    return {
        price: priceMatch ? priceMatch[1] : '',
        unitCost: unitCostMatch ? unitCostMatch[1] : '',
        measure: measureMatch ? measureMatch[0] : '',
        raw: text
    };
}


app.get('/get-items', async (req, res) => {
    try {
        const items = await db.collection(collectionName).find({}).toArray();
        res.json(items); // Ensure this includes the `createdAt` field
    } catch (error) {
        console.error('Error fetching items:', error);
        res.status(500).send('Error fetching items from the database.');
    }
  });


app.get('/client-get-items', async (req, res) => {
    try {
        const items = await db.collection(collectionName).find({}).toArray();
        res.json(items); // Ensure this includes the `createdAt` field
    } catch (error) {
        console.error('Error fetching client-get-items:', error);
        res.status(500).send('Error fetching items from the database.');
    }
    });

// Start the server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});


app.get('/api/items', async (req, res) => {
  try {
    const { brand, stateCode, storeName, isCageFree, isOrganic, isFreeRange, purchased } = req.query;

    // Build the query object
    const query = {};
    if (brand) query.brand = new RegExp(brand, 'i'); // Case-insensitive regex search
    if (stateCode) query.stateCode = stateCode;
    if (storeName) query.storeName = storeName;
    if (zipCode) query.zipCode = zipCode;
    if (color) query.color = color;
    if (isCageFree !== undefined) query.isCageFree = isCageFree === 'true';
    if (isOrganic !== undefined) query.isOrganic = isOrganic === 'true';
    if (isFreeRange !== undefined) query.isFreeRange = isFreeRange === 'true';
    if (isPastureRaised !== undefined) query.isPastureRaised = isPastureRaised === 'true';
    if (purchased !== undefined) query.purchased = purchased === 'true';

    const items = await ItemModel.find(query);
    res.json(items);
  } catch (error) {
    console.error('Error fetching items:', error);
    res.status(500).send('Error fetching items.');
  }
});


// Endpoint to search for stores
app.get('/api/stores/search', async (req, res) => {
    const { query } = req.query; // Get the search query from the request
    try {
        const stores = await Store.find({
            name: { $regex: query, $options: 'i' } // Case-insensitive search
        }).select('name'); // Only return the name field
        res.json(stores);
    } catch (error) {
        console.error('Error fetching stores:', error);
        res.status(500).send('Server error');
    }
});


app.get('/api/stores', async (req, res) => {
    try {
      const stores = await Store.find().select('name'); // Fetch all stores, only return the name field
      res.json(stores);
    } catch (error) {
      console.error('Error fetching stores:', error);
      res.status(500).send('Server error');
    }
});
