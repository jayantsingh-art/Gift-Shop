import React from "react";
import { Helmet } from "react-helmet-async";

import Hero from "../components/Hero";
import LatestCollection from "../components/LatestCollection";
import BestSeller from "../components/BestSeller";
import OurPolicy from "../components/OurPolicy";
import NewsletterBox from "../components/NewsletterBox";
import Testimonials from "../components/Testimonials";

const Home = () => {
  return (
    <>
      <Helmet>
        <title>
          Wholesale Wedding Gifts & Return Gifts in India | Gift Shop
        </title>
        <meta
          name="description"
          content="Buy wholesale wedding gifts, return gifts, trays, baskets and festive gift packaging from Gift Shop. Trusted bulk supplier across India."
        />
        <link rel="canonical" href="https://gifthouse.vercel.app/" />
      </Helmet>

      <div>
        <Hero />
        <LatestCollection />
        <BestSeller />
        <Testimonials />
        <OurPolicy />
        <NewsletterBox />
      </div>
    </>
  );
};

export default Home;
