import React, { useState, useRef } from 'react';
import { stores_colors } from './stores_colors';

function ListTable({ items, formatUnitCost }) {
  const [tooltipContent, setTooltipContent] = useState('');
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });
  const [isTooltipVisible, setIsTooltipVisible] = useState(false);
  const tooltipTimeoutRef = useRef(null);

  const handleMouseEnter = (event, item) => {
    if (tooltipTimeoutRef.current) {
      clearTimeout(tooltipTimeoutRef.current);
    }

    const mouseX = event.clientX;
    const mouseY = event.clientY;

    tooltipTimeoutRef.current = setTimeout(() => {
      const { storeName, stateCode, zipCode, createdAt } = item;
      const createdAtDate = new Date(createdAt);
      const currentDate = new Date();
      const difference = currentDate - createdAtDate;
      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const timeSinceCreatedAt = `${days} days, ${hours} hours ago`;
      const content = `Store: ${storeName}<br>State: ${stateCode}<br>Zip: ${zipCode}<br>Item Added: ${timeSinceCreatedAt}`;
      setTooltipContent(content);
      setTooltipPosition({ top: mouseY + 10, left: mouseX + 10 });
      setIsTooltipVisible(true);
    }, 1000);
  };

  const handleMouseLeave = () => {
    if (tooltipTimeoutRef.current) {
      clearTimeout(tooltipTimeoutRef.current);
    }
    setIsTooltipVisible(false);
  };

  return (
    <div className="list-container" style={{ position: 'relative' }}>
      <table className="list-table">
        <thead>
          <tr>
            <th>Count</th>
            <th>Store</th>
            <th>Unit Cost</th>
            <th>Price</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr 
              key={`${item.id}-${item.storeName}-${index}`}
              style={{ backgroundColor: stores_colors[item.storeName] || 'black' }}
              onMouseEnter={(e) => handleMouseEnter(e, item)}
              onMouseLeave={handleMouseLeave}
            >
              <td>{item.count}</td>
              <td>{item.storeName}</td>
              <td>${formatUnitCost(item.unitCost)}</td>
              <td>${item.price}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {isTooltipVisible && tooltipContent && (
        <div
          className="tooltip"
          style={{
            position: 'fixed',
            top: tooltipPosition.top,
            left: tooltipPosition.left,
            zIndex: 1000,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            color: '#fff',
            padding: '5px 10px',
            borderRadius: '4px',
            pointerEvents: 'none',
          }}
          dangerouslySetInnerHTML={{ __html: tooltipContent }}
        />
      )}
    </div>
  );
}

function ListTableEggPricesPage({ items, formatUnitCost }) {
  const [tooltipContent, setTooltipContent] = useState('');
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });
  const [isTooltipVisible, setIsTooltipVisible] = useState(false);
  const tooltipTimeoutRef = useRef(null);

  const handleMouseEnter = (event, item) => {
    if (tooltipTimeoutRef.current) {
      clearTimeout(tooltipTimeoutRef.current);
    }

    const mouseX = event.clientX;
    const mouseY = event.clientY;

    tooltipTimeoutRef.current = setTimeout(() => {
      const { storeName, stateCode, zipCode } = item;
      const content = `Store: ${storeName}<br>State: ${stateCode}<br>Zip: ${zipCode}`;
      setTooltipContent(content);
      setTooltipPosition({ top: mouseY + 10, left: mouseX + 10 });
      setIsTooltipVisible(true);
    }, 1000);
  };

  const handleMouseLeave = () => {
    if (tooltipTimeoutRef.current) {
      clearTimeout(tooltipTimeoutRef.current);
    }
    setIsTooltipVisible(false);
  };

  return (
    <div className="list-container" style={{ position: 'relative' }}>
      <table className="list-table">
        <thead>
          <tr>
            <th>Count</th>
            <th>Store</th>
            <th>Unit Cost</th>
            <th>Price</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr 
              key={`${item.id}-${item.storeName}-${index}`}
              style={{ backgroundColor: stores_colors[item.storeName] || 'black' }}
              onMouseEnter={(e) => handleMouseEnter(e, item)}
              onMouseLeave={handleMouseLeave}
            >
              <td>{item.count}</td>
              <td>{item.storeName}</td>
              <td>${formatUnitCost(item.unitCost)}</td>
              <td>${item.price}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {isTooltipVisible && tooltipContent && (
        <div
          className="tooltip"
          style={{
            position: 'fixed',
            top: tooltipPosition.top,
            left: tooltipPosition.left,
            zIndex: 1000,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            color: '#fff',
            padding: '5px 10px',
            borderRadius: '4px',
            pointerEvents: 'none',
          }}
          dangerouslySetInnerHTML={{ __html: tooltipContent }}
        />
      )}
    </div>
  );
}

// Change to a single default export
const ListTableComponents = { ListTable, ListTableEggPricesPage };
export default ListTableComponents;
