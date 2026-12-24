// get the ninja-keys element
const ninja = document.querySelector('ninja-keys');

// add the home and posts menu items
ninja.data = [{
    id: "nav-about",
    title: "about",
    section: "Navigation",
    handler: () => {
      window.location.href = "/ai-folio/";
    },
  },{id: "nav-experience",
          title: "experience",
          description: "",
          section: "Navigation",
          handler: () => {
            window.location.href = "/ai-folio/experience/";
          },
        },{id: "nav-skills",
          title: "skills",
          description: "",
          section: "Navigation",
          handler: () => {
            window.location.href = "/ai-folio/skills/";
          },
        },{id: "nav-projects",
          title: "projects",
          description: "",
          section: "Navigation",
          handler: () => {
            window.location.href = "/ai-folio/projects/";
          },
        },{id: "nav-coding",
          title: "coding",
          description: "My competitive programming journey across online judges.",
          section: "Navigation",
          handler: () => {
            window.location.href = "/ai-folio/competitive-programming/";
          },
        },{id: "books-the-godfather",
          title: 'The Godfather',
          description: "",
          section: "Books",handler: () => {
              window.location.href = "/ai-folio/books/the_godfather/";
            },},{id: "news-a-simple-inline-announcement",
          title: 'A simple inline announcement.',
          description: "",
          section: "News",},{id: "news-a-long-announcement-with-details",
          title: 'A long announcement with details',
          description: "",
          section: "News",handler: () => {
              window.location.href = "/ai-folio/news/announcement_2/";
            },},{id: "news-a-simple-inline-announcement-with-markdown-emoji-sparkles-smile",
          title: 'A simple inline announcement with Markdown emoji! :sparkles: :smile:',
          description: "",
          section: "News",},{id: "projects-dynamic-sector-rotation-with-machine-learning",
          title: 'Dynamic Sector Rotation with Machine Learning',
          description: "The approach uses both supervised and unsupervised learning models to make informed allocation decisions.",
          section: "Projects",handler: () => {
              window.location.href = "/ai-folio/projects/DSRML/";
            },},{id: "projects-mern-ecommerce-website",
          title: 'MERN Ecommerce Website',
          description: "Full-stack e-commerce website",
          section: "Projects",handler: () => {
              window.location.href = "/ai-folio/projects/Ecom_App/";
            },},{id: "projects-doctor-appointment-booking",
          title: 'Doctor Appointment Booking',
          description: "A MERN appointment-booking app with patient, doctor, and admin dashboards.",
          section: "Projects",handler: () => {
              window.location.href = "/ai-folio/projects/doctor-appointments/";
            },},{id: "projects-interactive-portfolio-optimizer-dashboard",
          title: 'Interactive Portfolio Optimizer Dashboard',
          description: "A Modern Portfolio Theory dashboard comparing four allocation strategies with practical constraints, Monte Carlo simulation, and synchronized risk visualizations.",
          section: "Projects",handler: () => {
              window.location.href = "/ai-folio/projects/interactive-portfolio-optimizer/";
            },},{id: "projects-kalshi-btc-trading-engine",
          title: 'Kalshi BTC Trading Engine',
          description: "A real-time event-contract trading engine with data-quality gates, fill-confirmed execution, a live React dashboard, and deterministic backtesting.",
          section: "Projects",handler: () => {
              window.location.href = "/ai-folio/projects/kalshi-btc/";
            },},{id: "projects-portfolio-optimization-and-efficient-frontier-visualizer",
          title: 'Portfolio Optimization and Efficient Frontier Visualizer',
          description: "The model uses the Sharpe Ratio as the objective function and optimizes asset allocation via the SLSQP algorithm.",
          section: "Projects",handler: () => {
              window.location.href = "/ai-folio/projects/portfolio/";
            },},{id: "projects-nlp-product-recommendation-system",
          title: 'NLP Product Recommendation System',
          description: "A content-based apparel recommender using Bag-of-Words and TF-IDF to find similar products.",
          section: "Projects",handler: () => {
              window.location.href = "/ai-folio/projects/product-recommendations/";
            },},{id: "projects-trading-the-signature-of-informed-money",
          title: 'Trading the Signature of Informed Money',
          description: "Three behavioral hypotheses turned into trading signals, with positive out-of-sample returns from 2018 to 2023.",
          section: "Projects",handler: () => {
              window.location.href = "/ai-folio/projects/wqiqc/";
            },},{id: "projects-ethical-ai-case-competition",
          title: 'Ethical AI Case Competition',
          description: "Zicklin Case Competition (conceptualize an AI startup)",
          section: "Projects",handler: () => {
              window.location.href = "/ai-folio/projects/zicklin/";
            },},];
