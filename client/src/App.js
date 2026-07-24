// src/App.js
import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Line, Bubble } from 'react-chartjs-2';
import { BrowserRouter as Router, Route, Routes, Link, useNavigate, useLocation } from 'react-router-dom';
import 'chartjs-adapter-date-fns';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHome } from '@fortawesome/free-solid-svg-icons';
import './App.css';
import ItemInputForm from './ItemInputForm';
import { brands } from './brands';
import { stores } from './stores';
import About from './About';
import EggPricesPage from './EggPricesPage';
// import eggdexLogo from './media/eggdex-logo.png';
import eggImage from './media/egg-smile-nobg.png';
import { stores_colors } from './stores_colors';
import ListTableHomepage from './ListTableHomepage';

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

function AppContent() {
  const [items, setItems] = useState([]);
  const [stateCodes, setStateCodes] = useState([]);
  const [storeNames, setStoreNames] = useState([]);
  const [uniqueBrands, setUniqueBrands] = useState([]);
  const [filters, setFilters] = useState({
    brand: '',
    selectedBrands: [],
    showOrganic: false,
    showNotOrganic: false,
    showCageFree: false,
    showNotCageFree: false,
    showFreeRange: false,
    showNotFreeRange: false,
    showPastureRaised: false,
    showNotPastureRaised: false,
    showPurchased: false,
    showNotPurchased: false,
    stateCode: {},
    storeName: {},
  });
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNavVisible, setIsNavVisible] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [navTimeout, setNavTimeout] = useState(null); // State to hold the timeout ID

  useEffect(() => {
    const fetchItems = async () => {
      try {
        const response = await axios.get('http://192.168.86.134:3000/client-get-items');
        console.log('Fetched client-get-items:', response.data);
        setItems(response.data);

        const uniqueStateCodes = [...new Set(response.data.map(item => item.stateCode))];
        const uniqueStoreNames = [...new Set(response.data.map(item => item.storeName))];
        const uniqueBrands = [...new Set(response.data.map(item => item.brand))];

        setStateCodes(uniqueStateCodes);
        setStoreNames(uniqueStoreNames);
        setUniqueBrands(uniqueBrands);
      } catch (error) {
        console.error('Error fetching items:', error);
      }
    };

    fetchItems();
  }, []);

  const handleHomeClick = () => {
    setIsMenuOpen(false);
    setFilters({
      brand: '',
      selectedBrands: [],
      showOrganic: false,
      showNotOrganic: false,
      showCageFree: false,
      showNotCageFree: false,
      showFreeRange: false,
      showNotFreeRange: false,
      showPastureRaised: false,
      showNotPastureRaised: false,
      showPurchased: false,
      showNotPurchased: false,
      stateCode: {},
      storeName: {},
    });
    navigate('/');
    hideNavAfterDelay();
  };

  const handleBrandChange = (e) => {
    setFilters(prevFilters => ({
      ...prevFilters,
      brand: e.target.value,
    }));
  };

  const handleSuggestionClick = (brand) => {
    setFilters(prevFilters => {
      const isSelected = prevFilters.selectedBrands.includes(brand);
      const updatedSelectedBrands = isSelected
        ? prevFilters.selectedBrands.filter(b => b !== brand)
        : [...prevFilters.selectedBrands, brand];

      return {
        ...prevFilters,
        selectedBrands: updatedSelectedBrands,
        brand: '',
      };
    });
  };

  const hideNavAfterDelay = () => {
    if (navTimeout) {
      clearTimeout(navTimeout);
    }
    setNavTimeout(setTimeout(() => {
      setIsNavVisible(false);
    }, 4000));
  };

  const handleStoreSelect = (store) => {
    setFilters(prevFilters => ({
      ...prevFilters,
      storeName: store,
    }));
  };

  const [storeSearchTerm, setStoreSearchTerm] = useState('');
  const filteredStoreSuggestions = storeNames
    .filter(name => name && name.toLowerCase().includes(storeSearchTerm.toLowerCase()))
    .slice(0, 4);
    
  const handleStoreSearchChange = (e) => {
    setStoreSearchTerm(e.target.value);
  };

  const handleNavToggle = () => {
    setIsNavVisible(!isNavVisible);
    if (!isNavVisible) {
      hideNavAfterDelay();
    }
  };

  const toggleNav = () => {
    setIsNavVisible(prevState => !prevState);
  };

  const handleMouseLeave = () => {
    setNavTimeout(setTimeout(() => {
      setIsNavVisible(false);
    }, 400));
  };

  const handleMouseEnter = () => {
    if (navTimeout) {
      clearTimeout(navTimeout);
    }
  };

  const handleCheckboxChange = (filterName, value) => {
    if (typeof filters[filterName] === 'boolean') {
      setFilters(prevFilters => ({
        ...prevFilters,
        [filterName]: !prevFilters[filterName],
      }));
    } else {
      setFilters(prevFilters => ({
        ...prevFilters,
        [filterName]: {
          ...prevFilters[filterName],
          [value]: !prevFilters[filterName][value],
        },
      }));
    }
  };

  const [stateCodeSearch, setStateCodeSearch] = useState('');

  const filteredStateCodes = stateCodes.filter(code =>
    code.toLowerCase().includes(stateCodeSearch.toLowerCase()) || filters.stateCode[code]
  );

  const handleStateCodeSearchChange = (e) => {
    setStateCodeSearch(e.target.value);
  };

  const applyFilters = (items) => {
    return items.filter(item => {
      const matchesBrand = filters.selectedBrands.length === 0 || (item.brand && filters.selectedBrands.includes(item.brand));
      const matchesStateCode = Object.keys(filters.stateCode).every(code => !filters.stateCode[code]) || 
                               Object.keys(filters.stateCode).some(code => filters.stateCode[code] && item.stateCode === code);
      const matchesStoreName = Object.keys(filters.storeName).every(name => !filters.storeName[name]) || 
                               Object.keys(filters.storeName).some(name => filters.storeName[name] && item.storeName === name);
      const matchesOrganic = filters.showOrganic || filters.showNotOrganic ? (filters.showOrganic && item.isOrganic) || (filters.showNotOrganic && !item.isOrganic) : true;
      const matchesCageFree = filters.showCageFree || filters.showNotCageFree ? (filters.showCageFree && item.isCageFree) || (filters.showNotCageFree && !item.isCageFree) : true;
      const matchesColor = filters.showColor || filters.showNotColor ? (filters.showColor && item.color === filters.color) || (filters.showNotColor && item.color !== filters.color) : true;
      const matchesFreeRange = filters.showFreeRange || filters.showNotFreeRange ? (filters.showFreeRange && item.isFreeRange) || (filters.showNotFreeRange && !item.isFreeRange) : true;
      const matchesPurchased = filters.showPurchased || filters.showNotPurchased ? (filters.showPurchased && item.purchased) || (filters.showNotPurchased && !item.purchased) : true;
      const matchesPastureRaised = filters.showPastureRaised || filters.showNotPastureRaised ? (filters.showPastureRaised && item.isPastureRaised) || (filters.showNotPastureRaised && !item.isPastureRaised) : true;
      return matchesBrand && matchesColor && matchesStateCode && matchesStoreName && matchesOrganic && matchesCageFree && matchesFreeRange && matchesPurchased && matchesPastureRaised;
    });
  };

  const formatUnitCost = (value) => {
    if (typeof value !== 'number') {
      return '0.00';
    }
    if (Math.abs(value) < 1) {
      return value.toFixed(2).replace(/^0|^-0/, value < 0 ? '-' : '');
    } else {
      return value.toFixed(2);
    }
  };

  const filteredBrands = uniqueBrands.filter(brand => brand.toLowerCase().includes(filters.brand.toLowerCase())).slice(0, 4);

  return (
    <div className="container">
      <h1>Eggdex</h1>
      <div style={{ position: 'absolute', top: '2px', right: '5px', display: 'flex', alignItems: 'center' }}>
        {!isNavVisible && (
          <button 
            onClick={handleNavToggle}
            className="nav-toggle-button"
            style={{ fontSize: '16px', marginRight: '10px', marginTop: '12px', padding: '5px 10px' }}
          >
            Menu
          </button>
        )}
      </div>

      <nav className={`side-nav ${isNavVisible ? 'visible' : ''}`} onMouseLeave={handleMouseLeave} onMouseEnter={handleMouseEnter}>
        <button className="home-button" onClick={handleHomeClick}>
          <FontAwesomeIcon icon={faHome} />
        </button>
        <Link to="/add-item">
          <button className="add-item-button">Add New Item</button>
        </Link>
        <Link to="/egg-prices">
          <button className="egg-prices-button">Egg Prices</button>
        </Link>
        {location.pathname === '/' && (
          <button className="options-button" onClick={() => setIsMenuOpen(!isMenuOpen)}>
            {isMenuOpen ? 'Hide Options' : 'Options'}
          </button>
        )}
        <button className="inner-nav-toggle-button" onClick={toggleNav}>Close</button>
        <div className="egg-icon">
          <Link to="/about">
            <img src={eggImage} alt="About" />
          </Link>
        </div>
      </nav>

      {isNavVisible && <div className="overlay" onClick={() => setIsNavVisible(!isNavVisible)}></div>}

      <div className="main-content">
        <Routes>
          <Route path="/about" element={<About />} />
          <Route path="/add-item" element={
            <ItemInputForm 
              brands={brands} 
              setIsMenuOpen={setIsMenuOpen}
              setIsNavVisible={setIsNavVisible}
              selectBrands={filters.selectedBrands} 
              stores={stores} 
              storeSearchTerm={storeSearchTerm} 
              setStoreSearchTerm={setStoreSearchTerm}  
              filteredStoreSuggestions={filteredStoreSuggestions} 
              handleStoreSelect={handleStoreSelect} />} />
          <Route path="/egg-prices" element={
            <EggPricesPage 
              filters={filters} 
              setFilters={setFilters} 
              setIsNavVisible={setIsNavVisible}
              setIsMenuOpen={setIsMenuOpen} 
              handleCheckboxChange={handleCheckboxChange} 
              items={items} 
              formatUnitCost={formatUnitCost}
            />} 
          />
          <Route path="/" element={
            <HomePage 
              isMenuOpen={isMenuOpen}
              setIsNavVisible={setIsNavVisible}
              setIsMenuOpen={setIsMenuOpen} 
              stateCodes={stateCodes} 
              storeNames={storeNames} 
              uniqueBrands={uniqueBrands} 
              handleBrandChange={handleBrandChange} 
              filters={filters} 
              setFilters={setFilters} 
              handleSuggestionClick={handleSuggestionClick} 
              items={items} 
              filteredItems={applyFilters(items)} 
              handleCheckboxChange={handleCheckboxChange}
              formatUnitCost={formatUnitCost}
            />} 
          />
        </Routes>
      </div>
    </div>
  );
}

function HomePage({ isMenuOpen, setIsMenuOpen, stateCodes, storeNames, uniqueBrands, handleBrandChange, filters, handleSuggestionClick, items, filteredItems, handleCheckboxChange, formatUnitCost, isNavVisible, setIsNavVisible }) {
  
  useEffect(() => {
    if (location.pathname === '/') {
      setIsNavVisible(false);
    }
  }, [setIsNavVisible]);
  
  const filteredBrands = uniqueBrands.filter(brand => brand.toLowerCase().includes(filters.brand.toLowerCase())).slice(0, 4);

  const now = new Date();
  const seventyTwoHoursAgo = new Date(now.getTime() - 72 * 60 * 60 * 1000);
  const newEggEntriesCount = items.filter(item => new Date(item.createdAt) >= seventyTwoHoursAgo).length;

  const top8HighestUnitCostItems = [...items]
    .sort((a, b) => b.unitCost - a.unitCost)
    .slice(0, 8);

  const top8LowestUnitCostItems = [...items]
    .sort((a, b) => a.unitCost - b.unitCost)
    .slice(0, 8);

  const top8LowestUnitCostOrganicItems = [...items]
    .filter(item => item.isOrganic)
    .sort((a, b) => a.unitCost - b.unitCost)
    .slice(0, 8);

  const priceData = {
    labels: filteredItems.map(item => {
        return item.brand.length > 10 ? item.brand.substring(0, 14) + '...' : item.brand;
    }),
    datasets: [
      {
        label: 'Price',
        data: filteredItems.map(item => item.price),
        count: filteredItems.map(item => item.count),
        fill: false,
        borderColor: 'rgba(75,192,192,1)',
        borderWidth: 1,
        tension: 0.1,
        pointRadius: 0.5,
        pointHoverRadius: 6,
        pointBackgroundColor: 'rgba(75,192,192,1)',
      },
      {
        label: 'Unit Cost',
        data: filteredItems.map(item => item.unitCost),
        fill: false,
        borderColor: 'rgba(255,99,132,1)',
        borderWidth: 1,
        tension: 0.1,
        pointRadius: 0.5,
        pointHoverRadius: 6,
        pointBackgroundColor: 'rgba(255,99,132,1)',
      },
    ],
  };

  const recentItems = filteredItems
  .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  .slice(0, 22);

  const priceData22new = {
    labels: recentItems.map(item => item.brand),
    datasets: [
      {
        label: 'Price',
        data: recentItems.map(item => item.price),
        fill: false,
        borderColor: 'rgba(75,192,192,1)',
        borderWidth: 1,
        tension: 0.1,
        pointRadius: 0.7,
        pointHoverRadius: 6,
        pointBackgroundColor: 'rgba(75,192,192,1)',
      },
      {
        label: 'Unit Cost',
        data: recentItems.map(item => item.unitCost),
        fill: false,
        borderColor: 'rgba(255,99,132,1)',
        borderWidth: 1,
        tension: 0.1,
        pointRadius: 0.7,
        pointHoverRadius: 6,
        pointBackgroundColor: 'rgba(255,99,132,1)',
      },
    ],
  };

  const bubbleData = {
    datasets: [
      {
        label: 'Items',
        data: filteredItems.map(item => {
          const date = new Date(item.createdAt);
          return {
            x: isNaN(date) ? new Date() : date,
            y: item.price,
            r: item.count ? item.count * 0.5 : 3,
          };
        }),
        pointBackgroundColor: filteredItems.map(item => {
          return stores_colors[item.storeName] || 'rgba(200,165,200,.7)';
        }),
      },
    ],
  };

  const chartOptionsHome = {
    layout: {
      padding: {
        left: 10,
        right: 10,
        top: 10,
        bottom: 10,
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        grid: {
          display: false,
        },
      },
      y: {
        beginAtZero: true,
        grid: {
          display: false,
        },
      },
    },
  };

  const brandStats = items.reduce((acc, item) => {
    if (item.purchased) {
      if (!acc[item.brand]) {
        acc[item.brand] = { count: 0, totalCost: 0 };
      }
      acc[item.brand].count += item.count;
      acc[item.brand].totalCost += item.unitCost * item.count;
    }
    return acc;
  }, {});

  const brandStatsArray = Object.entries(brandStats).map(([brand, { count, totalCost }]) => ({
    brand,
    count,
    averageUnitCost: totalCost / count,
  }));

  return (
    <div>
      <h2>What's in your cart?
        <div style={{ fontFamily: 'monospace', marginBottom: '20px' }}>
          {`{ new_egg_entries: ${newEggEntriesCount} }`}
        </div>
      </h2>
      <div className="chart-container">
        <Line data={priceData} options={chartOptionsHome} />
      </div>
      <h2>Prices Over Time</h2>
      <div className="chart-container">
        <Bubble data={bubbleData} options={{
          scales: {
            x: {
              type: 'time',
              time: {
                unit: 'day',
              },
              title: {
                display: true,
                text: 'Date',
              },
            },
            y: {
              title: {
                display: true,
                text: 'Price',
              },
            },
          },
        }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ marginRight: '20px', flex: '1 1 300px', minWidth: '250px' }}>
          <h2>Premium Prices</h2>
          <ListTableHomepage items={top8HighestUnitCostItems} formatUnitCost={formatUnitCost} />
        </div>
        
        <div style={{ marginLeft: '10px', flex: '1 1 300px', minWidth: '250px' }}>
          <h2>Budget Buys</h2>
          <ListTableHomepage items={top8LowestUnitCostItems} formatUnitCost={formatUnitCost} />
        </div>
        
        <div style={{ marginLeft: '10px', flex: '1 1 300px', minWidth: '250px' }}>
          <h2>Organic Options</h2>
          <ListTableHomepage items={top8LowestUnitCostOrganicItems} formatUnitCost={formatUnitCost} />
        </div>
      </div>

      <div style={{ marginTop: '20px', flex: '1 1 300px', maxWidth: '100%', minWidth: '250px' }}>
        <h2>Brand Statistics</h2>
        <table className="brand-stats-table">
          <thead>
            <tr>
              <th style={{ width: '30ch' }}>Brand</th>
              <th style={{ width: '150px' }}>Eggs Purchased</th>
              <th style={{ width: '150px' }}>Average Egg Cost</th>
            </tr>
          </thead>
          <tbody>
            {brandStatsArray.map((stat, index) => (
              <tr key={index}>
                <td>{stat.brand}</td>
                <td>{stat.count}</td>
                <td>${formatUnitCost(stat.averageUnitCost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default App;
