import { Routes, Route } from 'react-router-dom';
import About from './About';
import Products from './Products';
import Contact from './Contact';
import Privacy from './Privacy';
import Terms from './Terms';

import './Home.css';
function Home() {
  return (
    <main className="main">
      <Routes>
        <Route path="/" element={<p>Welcome to the Home Page</p>} />
        <Route path="/about" element={<About />} />
        <Route path="/products" element={<Products />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
      </Routes>
    </main>
  );
}

export default Home;