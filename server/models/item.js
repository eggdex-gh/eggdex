// models/Item.js

const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  name: {
    type: String,
    default: ''
  },
  price: {
    type: Number,
    default: 0,
    min: 0 // Ensure price is non-negative
  },
  size: {
    type: String,
    enum: ['S', 'M', 'L', 'XL'], // Restrict to these options
    default: 'L'
  },
  unitCost: {
    type: Number,
    default: 0,
    min: 0 // Ensure unit cost is non-negative
  },
  count: {
    type: Number,
    default: 0, // Default value for count
    min: 0 // Ensure count is non-negative
  },
  raw: { 
    type: String,
    default: '' // New field added
  },
  createdAt: {
    type: Date,
    default: Date.now, // Automatically set the current date and time
  },
  storeName: {
    type: String, // Add storeName field
    required: true // Assuming it's required, adjust as needed
  },
  stateCode: {
    type: String, // Add stateCode field
    required: true // Assuming it's required, adjust as needed
  },
  zipCode: {
    type: String, // Add zipCode field
    required: true // Assuming it's required, adjust as needed
  },
  color: {
    type: String, // Add color field
    enum: ['white', 'brown'],
    default: '' // Default to an empty string if not specified
  },
  isCageFree: {
    type: Boolean, // Add isCageFree field
    default: false // Default to false if not specified
  },
  isOrganic: {
    type: Boolean, // Add isOrganic field
    default: false // Default to false if not specified
  },
  isFreeRange: {
    type: Boolean, // Add isFreeRange field
    default: false // Default to false if not specified
  },
  isPastureRaised: {
    type: Boolean, // Add isPastureRaised field
    default: false // Default to false if not specified
  },
  user: {
    type: String, // Add user field
    default: "anon" // Default to "anon" if not specified
  },
  purchased: {
    type: Boolean, // Add wasPurchased field
    required: true,
    default: false // Default to false if not specified
  },
  brand: {
    type: String,
    required: true, // Add brand field
    default: '' // Default to an empty string if not specified
  },
  verifiedUser: {
    type: Boolean, // Add verifiedUser field
    default: false // Default to false if not specified
  }
});

// Check if the model already exists before defining it
const ItemModel = mongoose.models.Item || mongoose.model('Item', itemSchema);

module.exports = ItemModel;
