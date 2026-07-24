import React, { useState, useEffect } from 'react';
import ListTableComponents from './ListTable';
import { Line } from 'react-chartjs-2';
import './EggPricesPage.css';
import { stores_colors } from './stores_colors';


function EggPricesPage({ filters, setFilters, handleCheckboxChange, items, formatUnitCost, setIsMenuOpen, setIsNavVisible }) {
  const [stateCode, setStateCode] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [filteredItems, setFilteredItems] = useState([]);

  useEffect(() => {
    setIsNavVisible(false);
    setIsMenuOpen(false);
  }, [setIsNavVisible, setIsMenuOpen]);

  const handleStateChange = (e) => {
    setStateCode(e.target.value);
  };

  const handleZipChange = (e) => {
    setZipCode(e.target.value);
  };

  const applyFilters = () => {
    const filtered = (items || []).filter(item => {
      const matchesState = stateCode ? item.stateCode === stateCode : true;
      const matchesZip = zipCode ? item.zipCode === zipCode : true;
      return matchesState && matchesZip;
    });
    setFilteredItems(filtered);
  };

  const resetFilters = () => {
    setStateCode('');
    setZipCode('');
    setFilteredItems(items || []);
  };

  useEffect(() => {
    if (Array.isArray(items)) {
      setFilteredItems(items);
    }
  }, [items]);

  const localPriceData = {
    labels: (filteredItems || []).map(item => item.brand),
    datasets: [
      {
        label: 'Price',
        data: (filteredItems || []).map(item => item.price),
        storeNames: (filteredItems || []).map(item => item.storeName),
        fill: false,
        borderColor: 'rgb(128, 0, 128)', // Dark Purple
        tension: 0.1,
        pointRadius: 1,
        borderWidth: 1,
        pointHoverRadius: 6,
        pointBackgroundColor: 'rgb(128, 0, 128)', // Dark Purple
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
      title: {
        display: true,
        text: `Egg Prices - ${stateCode} ${zipCode}`
      },
      tooltip: {
        callbacks: {
          label: function(tooltipItem) {
            const price = tooltipItem.raw;
            const storeName = tooltipItem.dataset.storeNames[tooltipItem.dataIndex];
            return `Price: $${price} (${storeName})`;
          }
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: 'Price ($)'
        }
      },
      x: {
        title: {
          display: true,
          text: 'Brand'
        }
      }
    }
  };

  const top8HighestUnitCostItems = [...(filteredItems || [])]
    .sort((a, b) => b.unitCost - a.unitCost)
    .slice(0, 8);

  const top8LowestUnitCostItems = [...(filteredItems || [])]
    .sort((a, b) => a.unitCost - b.unitCost)
    .slice(0, 8);

  const top8LowestUnitCostOrganicItems = [...(filteredItems || [])]
    .filter(item => item.isOrganic)
    .sort((a, b) => a.unitCost - b.unitCost)
    .slice(0, 8);

  const groupItemsByBrand = (items) => {
    return items.reduce((acc, item) => {
      if (!acc[item.brand]) {
        acc[item.brand] = [];
      }
      acc[item.brand].push(item);
      return acc;
    }, {});
  };

  const groupedItems = groupItemsByBrand(filteredItems);

  const { ListTable,ListTableEggPricesPage } = ListTableComponents;

  // State to manage which brand's table is expanded
  const [expandedBrand, setExpandedBrand] = useState(null);

  const toggleBrand = (brand) => {
    setExpandedBrand(expandedBrand === brand ? null : brand); // Toggle the brand
  };

  return (
    <div>
      <h2>Egg Prices</h2>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <input
            type="text"
            placeholder="Enter State Code"
            value={stateCode}
            onChange={handleStateChange}
          />
          <input
            type="text"
            placeholder="Enter Zip Code"
            value={zipCode}
            onChange={handleZipChange}
          />
          
          <div style={{ marginTop: '10px' }}>
            <button style={{ marginRight: '10px' }} onClick={applyFilters}>Search</button>
            <button onClick={resetFilters}>Reset</button>
          </div>
        </div>
        
        <div style={{ marginLeft: '20px', textAlign: 'center' }}>
          <div>Showing results for <span style={{ fontWeight: 'bold', textDecoration: 'underline' }}>{stateCode}</span> <span style={{ fontWeight: 'bold', textDecoration: 'underline' }}>{zipCode}</span></div>
          <div>Record Count: {filteredItems.length}</div>
          <div>Unique Store Count: {new Set(filteredItems.map(item => item.storeName)).size}</div>
          <div>Unique Brand Count: {new Set(filteredItems.map(item => item.brand)).size}</div>
        </div>
      </div>
      <div>
        <h2>Local Prices</h2>
        <div className="chart-container">
          {filteredItems && filteredItems.length > 0 && (
            <Line data={localPriceData} options={chartOptions} />
          )}
        </div>        
        <h2>Premium </h2>
        <div className="tables-container">
          <div className="table-wrapper">
            <h2>Premium</h2>
            <ListTable items={top8HighestUnitCostItems} formatUnitCost={formatUnitCost} />
          </div>
          <div className="table-wrapper">
            <h2>Budget</h2>
            <ListTable items={top8LowestUnitCostItems} formatUnitCost={formatUnitCost} />
          </div>
        </div>
        <h2>Organic </h2>
        <ListTable items={top8LowestUnitCostOrganicItems} formatUnitCost={formatUnitCost} />
        <h2>By Brands</h2>
        {Object.keys(groupedItems).map(brand => {
          const isExpanded = expandedBrand === brand; // Check if the current brand is expanded
          return (
            <div key={brand}>
              <h3 onClick={() => toggleBrand(brand)} style={{ cursor: 'pointer' }}>
                {brand} {isExpanded ? '▲' : '▼'} {/* Arrow indicator */}
              </h3>
              {isExpanded && ( // Render the table only if expanded
                <ListTableEggPricesPage
                  items={groupedItems[brand].map(item => {
                    const storeColor = item.storeName && stores_colors[item.storeName];
                    return {
                      ...item,
                      color: storeColor || 'black'
                    };
                  })} 
                  formatUnitCost={formatUnitCost}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default EggPricesPage;
