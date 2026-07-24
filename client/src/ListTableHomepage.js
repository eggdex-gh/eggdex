import React, { useState, useRef } from 'react';
import { stores_colors } from './stores_colors';

function ListTableHomepage({ items, formatUnitCost }) {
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
            <th>Brand</th>
            <th>Ct.</th>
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
              <td>{item.brand}</td>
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

export default ListTableHomepage;
