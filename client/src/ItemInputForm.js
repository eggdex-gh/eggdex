import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import styles from './iteminputstepform.module.css'; // Import CSS module
import { brands } from './brands';
import { stores } from './stores';

function ItemInputForm({ brands = [], stores = [], setIsMenuOpen, setIsNavVisible }) {
  const [formData, setFormData] = useState({
    name: 'temp',
    brand: '',
    price: '',
    size: 'L',
    unitCost: '',
    count: '12',
    raw: '',
    color: 'white',
    createdAt: new Date().toISOString(),
    storeName: '',
    stateCode: 'AL',
    zipCode: '',
    isCageFree: false,
    isOrganic: false,
    isPastureRaised: false,
    isFreeRange: false,
    user: 'anon',
    purchased: false,
    verifiedUser: false,
    showBrandSuggestions: true,
    showStoreSuggestions: true,
  });

  const [zipCodeError, setZipCodeError] = useState(''); // State for zip code error message


  useEffect(() => {
    setIsMenuOpen(false);
    setIsNavVisible(false);
  }, [setIsMenuOpen, setIsNavVisible]);

  const [currentStep, setCurrentStep] = useState(1);
  const [brandSearchTerm, setBrandSearchTerm] = useState('');
  const [storeSearchTerm, setStoreSearchTerm] = useState('');
  const [brandSelected, setBrandSelected] = useState(false);
  const [storeSelected, setStoreSelected] = useState(false);

  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prevData => {
      const updatedData = { ...prevData, [name]: type === 'checkbox' ? checked : value };

      // Calculate unitCost if price or count changes
      if (name === 'price' || name === 'count') {
        const price = parseFloat(updatedData.price) || 0;
        const count = parseInt(updatedData.count, 10) || 1;
        updatedData.unitCost = (price / count).toFixed(2);
      }

      return updatedData;
    });

    if (name === 'zipCode') {
      if (!/^\d{0,5}$/.test(value)) {
        setZipCodeError('Zip code must be a 5-digit number.');
      } else {
        setZipCodeError(''); // Clear error if valid
      }
    }
  };

  const handleNextStep = () => {
    setCurrentStep((prevStep) => prevStep + 1);
  };

  const handlePreviousStep = () => {
    setCurrentStep((prevStep) => prevStep - 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.zipCode.length !== 5) {
      setZipCodeError('Zip code must be exactly 5 digits.');
      return; // Prevent submission if invalid
    }
    try {
      const response = await axios.post('http://192.168.86.134:3000/api/items', formData);
      console.log('Response:', response.data);
      alert('Item successfully added!');
      navigate('/');
    } catch (error) {
      console.error('Error submitting form:', error);
      alert('Failed to add item.');
    }
  };

  // Filter brand suggestions based on input
  const filteredBrands = brands
    .filter(brand => brand.toLowerCase().includes(brandSearchTerm.toLowerCase()))
    .slice(0, 4); // Limit to the first 4 suggestions

  const handleBrandChange = (e) => {
    setBrandSearchTerm(e.target.value);
    setFormData(prevData => ({ ...prevData, brand: e.target.value }));
  };

  const handleBrandSuggestionClick = (brand) => {
    setFormData(prevData => ({
      ...prevData,
      brand
    }));
    setBrandSearchTerm(''); // Clear the search term
    setBrandSelected(true);
  };

  const handleRemoveBrand = () => {
    setFormData(prevData => ({
      ...prevData,
      brand: '',
      showBrandSuggestions: true
    }));
    setBrandSelected(false);
  };

  // Store selection logic
  const filteredStores = stores
    .filter(store => store.toLowerCase().includes(storeSearchTerm.toLowerCase()))
    .slice(0, 4); // Limit to the first 4 suggestions

  const handleStoreChange = (e) => {
    setStoreSearchTerm(e.target.value);
  };

  const handleStoreSelect = (store) => {
    setFormData(prevData => ({
      ...prevData,
      storeName: store
    }));
    setStoreSearchTerm(''); // Clear the search term
    setStoreSelected(true);
  };

  const handleRemoveStore = () => {
    setFormData(prevData => ({
      ...prevData,
      storeName: '',
      showStoreSuggestions: true
    }));
    setStoreSelected(false);
  };

  const handleCountChange = (e) => {
    const selectedCount = e.target.value;
    setFormData(prevData => ({
      ...prevData,
      count: selectedCount,
    }));
  };
  

  return (
    <div className={styles.container}>
      <div className={styles.steps}>
        <div className={`${styles.step} ${currentStep >= 1 ? styles.active : ''}`}>
          <div className={styles.liner}></div>
          <span>Brand</span>
        </div>
        <div className={`${styles.step} ${currentStep >= 2 ? styles.active : ''}`}>
          <div className={styles.liner}></div>
          <span>Store</span>
        </div>
        <div className={`${styles.step} ${currentStep >= 3 ? styles.active : ''}`}>
          <div className={styles.liner}></div>
          <span>Location</span>
        </div>
        <div className={`${styles.step} ${currentStep >= 4 ? styles.active : ''}`}>
          <div className={styles.liner}></div>
          <span>Product Details</span>
        </div>
        <div className={`${styles.step} ${currentStep >= 5 ? styles.active : ''}`}>
          <div className={styles.liner}></div>
          <span>Attributes</span>
        </div>
        <div className={`${styles.step} ${currentStep >= 6 ? styles.active : ''}`}>
          <div className={styles.liner}></div>
          <span>Final Details</span>
        </div>
      </div>
      <div className={styles.sliderCtr}>
        <div className={styles.slider}>
          {currentStep === 1 && (
            <form className={styles.sliderForm}>
              <h2>Select Brand</h2>
              <input 
                type="text" 
                name="brand" 
                value={brandSearchTerm} 
                onChange={handleBrandChange} 
                placeholder="Enter brand name" 
                readOnly={brandSelected}
              />
              {brandSearchTerm && !brandSelected && filteredBrands.length > 0 && (
                <div className={styles.brandSuggestions}>
                  {filteredBrands.map((brand, index) => (
                    <button key={index} className={styles.suggestionItem} onClick={() => handleBrandSuggestionClick(brand)}>
                      {brand}
                    </button>
                  ))}
                </div>
              )}
              {brandSelected && (
                <div className={styles.selectedItem}>
                  {formData.brand}
                  <button onClick={handleRemoveBrand} style={{ marginLeft: '10px' }}>Remove</button>
                </div>
              )}
              <br />
              <div className={styles.buttonGroup}>
                <button type="button" className={styles.next} onClick={handleNextStep}>Next</button>
              </div>
            </form>
          )}
          {currentStep === 2 && (
            <form className={styles.sliderForm}>
              <h2>Select Store</h2>
              <input
                type="text"
                name="storeName"
                value={storeSearchTerm}
                onChange={handleStoreChange}
                placeholder="Search for a store..."
                readOnly={storeSelected}
              />
              {storeSearchTerm && !storeSelected && filteredStores.length > 0 && (
                <div className={styles.storeSuggestions}>
                  {filteredStores.map((store, index) => (
                    <button key={index} className={styles.suggestionItem} onClick={() => handleStoreSelect(store)}>
                      {store}
                    </button>
                  ))}
                </div>
              )}
              {storeSelected && (
                <div className={styles.selectedStore}>
                  {formData.storeName}
                  <button onClick={handleRemoveStore} style={{ marginLeft: '10px' }}>Remove</button>
                </div>
              )}
              <br />
              <div className={styles.buttonGroup}>
                <button type="button" className={styles.previous} onClick={handlePreviousStep}>Back</button>
                <button type="button" className={styles.next} onClick={handleNextStep}>Next</button>
              </div>
            </form>
          )}
          {currentStep === 3 && (
            <form className={styles.sliderForm}>
              <h2>Location Details</h2>
              <label className={styles.input}>
                <select name="stateCode" value={formData.stateCode} onChange={handleChange}>
                  {['AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'].map(state => (
                    <option key={state} value={state}>{state}</option>
                  ))}
                </select>
              </label><br></br>
              <label className={styles.input}>
                <input 
                  type="text" 
                  name="zipCode" 
                  value={formData.zipCode} 
                  onChange={handleChange} 
                  placeholder="Zip Code" 
                  pattern="[0-9]{5}"
                />
              </label>
              <div className={styles.buttonGroup}>
                <button type="button" className={styles.previous} onClick={handlePreviousStep}>Back</button>
                <button type="button" className={styles.next} onClick={handleNextStep}>Next </button>
              </div>
            </form>
          )}
          {currentStep === 4 && (
            <form className={styles.sliderForm}>
              <h2>Product Details</h2>
              <label className={styles.input}>
                <input type="number" name="price" value={formData.price} onChange={handleChange} placeholder="Price" />
              </label>
              <br />
              <label className={styles.input}>
              <label htmlFor="count">Count:</label>
                <select name="count" value={formData.count} onChange={handleCountChange}>
                  <option value="3">3</option>
                  <option value="4">4</option>
                  <option value="5">5</option>
                  <option value="6">6</option>
                  <option value="7">7</option>
                  <option value="8">8</option>
                  <option value="9">9</option>
                  <option value="10">10</option>
                  <option value="11">11</option>
                  <option value="12">12</option>
                  <option value="18">18</option>
                  <option value="24">24</option>
                  <option value="30">30</option>
                  <option value="60">60</option>
                </select>
              </label>
              <br />
              <label className={styles.input}>
                <select name="color" value={formData.color} onChange={handleChange}>
                  <option value="">Select Color</option>
                  <option value="white">White</option>
                  <option value="brown">Brown</option>
                </select>
              </label>
              <br /><br></br>
              <label className={styles.input}>
                <select name="size" value={formData.size} onChange={handleChange}>
                  {['S', 'M', 'L', 'XL'].map(option => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
              <br />
              <div className={styles.buttonGroup}>
                <button type="button" className={styles.previous} onClick={handlePreviousStep}>Back</button>
                <button type="button" className={styles.next} onClick={handleNextStep}>Next</button>
              </div>
            </form>
          )}
          {currentStep === 5 && (
            <form className={styles.sliderForm}>
              <h2>Attributes</h2>
              <label>
                <input type="checkbox" name="isOrganic" checked={formData.isOrganic} onChange={handleChange} />
                Organic
              </label>
              <br />
              <label>
                <input type="checkbox" name="isPastureRaised" checked={formData.isPastureRaised} onChange={handleChange} />
                Pasture Raised
              </label>
              <br />
              <label>
                <input type="checkbox" name="isFreeRange" checked={formData.isFreeRange} onChange={handleChange} />
                Free Range
              </label>
              <br />
              <label>
                <input type="checkbox" name="isCageFree" checked={formData.isCageFree} onChange={handleChange} />
                Cage Free
              </label>
              <br />
              <div className={styles.buttonGroup}>
                <button type="button" className={styles.previous} onClick={handlePreviousStep}>Back</button>
                <button type="button" className={styles.next} onClick={handleNextStep}>Next</button>
              </div>
            </form>
          )}
          {currentStep === 6 && (
            <form className={styles.sliderForm} onSubmit={handleSubmit}>
              <h2>Final Details</h2>
              <label className={styles.input}>
                <input type="text" name="user" value={formData.user} onChange={handleChange} placeholder="Username" />
              </label>
              <label>
                <input type="checkbox" name="purchased" checked={formData.purchased} onChange={handleChange} />
                Purchased
              </label>
              <div className={styles.buttonGroup}>
                <button type="button" className={styles.previous} onClick={handlePreviousStep}>Previous Step</button>
                <button type="submit" className={styles.submitButton}>Submit Item</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default ItemInputForm;
