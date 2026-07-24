import React from 'react';
import gastonGif from './media/gaston_edit.gif';

const About = () => {
  return (
    <div>
      <h2>About</h2><br />
      <p>Hi, i&apos;m Jake. I eat A LOT of eggs. Maybe I dont each the most of all the people you know, but enough where I had to ask myself, &quot;What&apos;s my unit cost?&quot;. Enough where I've thought, "How did Gaston afford his egg habit?". To give probably TMI into my egg-obsession, I currently buy egg whites in bulk from Costco and buy regular eggs, usually the 30 count, to improve my per egg unit cost and so that i dont miss out on all the yolky goodness. <br></br><br></br> Relatable? Probably not yet :P. But like many of you out there, a core part of my day to day decision consists of trying to be more health concious about my food. I&apos;m also always on the hunt for a good deal. I&apos;ve found that the best way to do this is to know what you are looking for and know where to find it. This is where Eggdex comes in.        <br></br><br></br></p>

      <div style={{ textAlign: 'center' }}>
        <img style={{width: '70%'}} src={gastonGif} alt="Gaston" />
      </div>
      <br></br>
      <br></br>
    <h3>Home Page</h3>
      <p>The home page of Eggdex provides a live look at the most recent egg prices from the database and features egg prices from across the US. The Options tab allows you to filter the egg prices by state and zip code, brand, and other helpful details such as cage free, free range, organic,etc. </p><br/>
      <h3>Add New Item Form</h3>
      <p>The add new item form allows users to input details of new egg products, including price, size, and brand.</p><br/><br/>
      <h3>Egg Prices Page</h3>
      <p>The egg prices page displays a list of egg products with their prices, allowing users to compare and find the best deals.</p>
      <br />
      <h3>Roadmap</h3>
      <br />
        <ol>
          <li style={{ textDecoration: 'line-through' }}>Add State and Zip Code filters to the egg prices page</li>
          <li>Filter by 'distance from me' on the egg prices page</li>
          <li>Update form to allow for more input options like store address</li>
          <li>User Accounts </li>
          <ul>
            <li>Add a way to track the cost of eggs over time</li>
            <li>Add a way to track the cost of eggs by brand</li>
          </ul>
          <li>Automate the process of adding new items to the database</li>
          <ul>
            <li>Start with targeted stores and brands</li>
          </ul>
        </ol>
    </div>
  );
};

export default About; 