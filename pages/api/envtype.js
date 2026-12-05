// Next.js API route for /api/envtype
import accessLog from '../../utils/accessLog';
import { getEnvironmentType } from '../../utils/environment';

export default function handler(req, res) {
  accessLog(req, res);
  res.status(200).json({ envType: getEnvironmentType() });
}
