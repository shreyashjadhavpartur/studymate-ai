import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '../api/client';

// Documents that finished processing and can be used for AI features.
export function useReadyDocuments() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/documents')
      .then(({ data }) => setDocuments(data.documents.filter((d) => d.status === 'ready')))
      .catch((err) => toast.error(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return { documents, loading };
}
