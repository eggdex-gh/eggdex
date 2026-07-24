export const stores = [
    // Corner Convenience Stores (same color)
    ["7-Eleven", "rgba(255, 165, 0, 0.2)"], // Light translucent orange
    ["Circle K", "rgba(255, 165, 0, 0.2)"], // Light translucent orange
    ["CVS Pharmacy", "rgba(255, 165, 0, 0.2)"], // Light translucent orange
    ["Dollar General", "rgba(255, 165, 0, 0.2)"], // Light translucent orange
    ["Family Dollar", "rgba(255, 165, 0, 0.2)"], // Light translucent orange
    ["Sheetz", "rgba(255, 165, 0, 0.2)"], // Light translucent orange

    // Big Box Stores (same color)
    ["Costco", "rgba(0, 0, 255, 0.2)"], // Light translucent blue
    ["Target", "rgba(0, 0, 255, 0.2)"], // Light translucent blue
    ["Walmart", "rgba(0, 0, 255, 0.2)"], // Light translucent blue

    // Regular Grocery Stores (same color)

    ["Aldi", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Albertsons", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Harris Teeter", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Kroger", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Food Lion", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Giant Eagle", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Meijer", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Publix", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Stop & Shop", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["ShopRite", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Sprouts Farmers Market", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Food 4 Less", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Market Basket", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Giant Food Stores", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Vons", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Raley's", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Ralphs", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Lidl", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Trader Joe's", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["Whole Foods", "rgba(0, 255, 0, 0.2)"], // Light translucent green

    // Test Stores (same color)
    ["TestStore", "rgba(0, 255, 0, 0.2)"], // Light translucent green
    ["SC001", "rgba(0, 255, 0, 0.2)"], // Light translucent green


    // Small Boutique Stores (same color)
    ["Tyner Pond Farm", "rgba(255, 0, 0, 0.2)"], // Light translucent red
    ["Raw Milk Boca", "rgba(255, 0, 0, 0.2)"], // Light translucent red

    // Other Stores
    ["Other", "rgba(128, 0, 128, 0.2)"], // Light translucent purple
    ["WinCo Foods", "rgba(128, 0, 128, 0.2)"], // Light translucent purple
    ["Sprouts Farmers Market", "rgba(128, 0, 128, 0.2)"], // Light translucent purple
    ["H-E-B", "rgba(128, 0, 128, 0.2)"], // Light translucent purple
];

export const stores_colors = stores.reduce((acc, [store, color]) => {
    acc[store] = color;
    return acc;
}, {});


