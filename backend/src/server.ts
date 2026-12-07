//npm install pdf-parse mammoth xlsx csv-parse
import express from 'express';
import connectToDB from './config/connectToDB';
import dotenv from 'dotenv';
import cors from 'cors';

dotenv.config();

const app = express();

app.use(cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
}));

app.use(express.json());

connectToDB();

app.get('/', (req, res) => {
    res.send('Hello, World!');
});

import authRoutes from './routes/auth.routes';
import uploadRoutes from './routes/upload.routes';  
import chatRoutes from './routes/chat.routes';
app.use('/api/auth', authRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/chat', chatRoutes);


const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
