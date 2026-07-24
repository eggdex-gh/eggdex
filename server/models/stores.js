const mongoose = require('mongoose');


const locationItemHistorySchema = new mongoose.Schema({
    itemId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Item',
    },
});

const locationSchema = new mongoose.Schema({
    locationId: {
        type: String,
        unique: true,
        trim: true,
    },
    stateCode: {
        type: String,
        required: true,
        trim: true,
    },
    zipCode: {
        type: String,
        required: true,
        trim: true,
    },
    address: {
        type: String,
        trim: true,
    },
    itemHistory: [locationItemHistorySchema],
});

const storeSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
    },
    locations: [locationSchema]
}, {
    timestamps: true,
});

module.exports = mongoose.model('Store', storeSchema);
