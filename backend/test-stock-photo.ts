import { stockPhotoService } from './src/api/image-description/stock-photo-service';
import './src/agents/config';
import { config } from 'dotenv';
config();

async function runTest() {
  try {
    const result = await stockPhotoService.findStockImage('coding workshop');
    console.log('Success:', result);
  } catch (error) {
    console.error('Failed:', error);
  }
}

runTest();
