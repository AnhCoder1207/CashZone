import { PayOS } from '@payos/node';
import { getSetting } from '../db/schema.js';
import { decrypt } from '../utils/crypto.js';

function getPayOSConfig() {
  const clientIdRaw = getSetting('payos_client_id') || '';
  const apiKeyRaw = getSetting('payos_api_key') || '';
  const checksumKeyRaw = getSetting('payos_checksum_key') || '';

  return {
    clientId: clientIdRaw ? decrypt(clientIdRaw) : '',
    apiKey: apiKeyRaw ? decrypt(apiKeyRaw) : '',
    checksumKey: checksumKeyRaw ? decrypt(checksumKeyRaw) : ''
  };
}

let payosInstance = null;

function getPayOS() {
  if (payosInstance) return payosInstance;
  const config = getPayOSConfig();
  if (!config.clientId || !config.apiKey || !config.checksumKey) {
    throw new Error('PayOS credentials are not fully configured in settings.');
  }
  payosInstance = new PayOS({
    clientId: config.clientId,
    apiKey: config.apiKey,
    checksumKey: config.checksumKey
  });
  return payosInstance;
}

export async function createPayout({ accountNumber, bankCode, amount, accountName, description, reference }) {
  const payos = getPayOS();
  try {
    const payoutData = {
      toAccountNumber: accountNumber,
      toBin: bankCode,
      amount: parseInt(amount, 10),
      description,
      referenceId: reference
    };
    
    const result = await payos.payouts.create(payoutData);
    return result;
  } catch (error) {
    console.error('PayOS Create Payout Error:', error);
    throw error;
  }
}
