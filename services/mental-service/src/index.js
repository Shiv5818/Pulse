require('dotenv').config();
const express = require('express');
const cors = require('cors');
const authMiddleware = require('./middleware/auth');
const mentalRoutes = require('./routes/mental');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_, res) => res.json({ status: 'ok', service: 'mental' }));

app.use('/api/v1/mental', authMiddleware, mentalRoutes);

const PORT = process.env.PORT || 8006;
app.listen(PORT, () => console.log(`🚀  Mental service on :${PORT}`));
