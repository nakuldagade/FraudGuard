import { useParams } from 'react-router';
import { TransactionView } from '../../components/transaction/TransactionView';

export default function TransactionPage() {
  const { id = '' } = useParams();
  return <TransactionView key={id} id={id} />;
}
