import React, { useState, useEffect, useTransition } from 'react'; // 👈 ajoute useTransition
import { format } from 'date-fns';
import { ClientData } from '@/app/lib/definition';
import { useDate } from '@/app/contexte/dateContexte';
import { addNewClientData } from '@/app/lib/actionsClients';
import {
  Stepper, Step, StepLabel, Button, TextField, Typography, Box, Stack,
  ThemeProvider, createTheme
} from '@mui/material';
import ClickableMap from './ClickableMap';
import AdresseAutoComplete from './AdresseAutoComplete';
import { XMarkIcon } from '@heroicons/react/24/outline';

const theme = createTheme({
  palette: {
    primary: { main: '#166534' },
  },
});

const defaultClient = (currentDate: Date): ClientData => ({
  raison_sociale: '', date_installation: currentDate,
  contact_principal: '', role_contact_principal: 'Autre', adresse_site: '',
  code_postal: '', ville: '', pays: 'France', email_principal: '', tel_principal: '',
  contact_facturation: '', tel_facturation: '', email_facturation: '', adresse_facturation: '',
  info_facturation: '', contact_site: '', tel_contact_site: '', acces: '', info_generale: '',
  entreprise: '', adresse_lat: 0, adresse_lng: 0, point_gps: '', signature: false, sur_planning: false,
  mandat_sepa_envoye: false, facture_mensuelle: false, mandat_sepa_signe_programme: false,
  nb_seaux_theorique_5l: 0, nb_seaux_theorique_22l: 0, nb_seaux_theorique_120l: 0,
  chiffre_affaire_theorique: 0, archived: false, archived_at : null
});

const DEPOT_COORDS: [number, number] = [47.761960679744554, 7.3594077260622095];

const steps = [
  'Informations générales',
  'Sur site',
  'Facturation',
  'Carte & Logistique',
  'Seaux',
  'Horaires de collecte',
];

const NewClientStepperForm = ({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) => {
  const { currentDate } = useDate();
  const [activeStep, setActiveStep] = useState(0);
  const [formData, setFormData] = useState<ClientData>(defaultClient(currentDate));
  const [mapCenter, setMapCenter] = useState<[number, number]>(DEPOT_COORDS);
  const [isSubmitting, setIsSubmitting] = useState(false); // 👈 Ajout de l'état de chargement

  useEffect(() => {
    if (isOpen) {
      setActiveStep(0);
      setFormData(defaultClient(currentDate));
      setMapCenter(DEPOT_COORDS);
      setIsSubmitting(false); // 👈 Reset de l'état de chargement
    }
  }, [isOpen, currentDate]);

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async () => {
    // 👈 Protection contre les clics multiples
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true); // 👈 Désactiver le bouton

    try {
      formData.nb_seaux_theorique_5l = Number(formData.nb_seaux_theorique_5l);
      formData.nb_seaux_theorique_22l = Number(formData.nb_seaux_theorique_22l);
      formData.nb_seaux_theorique_120l = Number(formData.nb_seaux_theorique_120l);
      formData.chiffre_affaire_theorique = Number(formData.chiffre_affaire_theorique);
      await addNewClientData(formData);
      onClose();
    } catch (error) {
      console.error('Erreur lors de la création du client:', error);
      // 👈 Afficher l'erreur à l'utilisateur
      if (error instanceof Error) {
        alert(`Erreur: ${error.message}`);
      } else {
        alert('Une erreur est survenue lors de la création du client.');
      }
    } finally {
      setIsSubmitting(false); // 👈 Réactiver le bouton
    }
  };

  const renderStepContent = (step: number) => {
    switch (step) {
      case 0:
        return (
          <Stack spacing={2}>
            <Stack spacing={2} direction={{ xs: 'column', sm: 'row' }}>
              <TextField fullWidth label="Raison sociale" name="raison_sociale" value={formData.raison_sociale} onChange={handleChange} />
              <TextField fullWidth label="Date d'installation" type="date" name="date_installation" value={format(formData.date_installation, 'yyyy-MM-dd')} onChange={handleChange} InputLabelProps={{ shrink: true }} />
            </Stack>
            <Stack spacing={2} direction={{ xs: 'column', sm: 'row' }}>
              <TextField fullWidth label="Contact principal" name="contact_principal" value={formData.contact_principal} onChange={handleChange} />
              <TextField fullWidth label="Email principal" name="email_principal" value={formData.email_principal} onChange={handleChange} />
              <TextField fullWidth label="Téléphone principal" name="tel_principal" value={formData.tel_principal} onChange={handleChange} />
            </Stack>
          </Stack>
        );
      case 1:
        return (
          <Stack spacing={2}>
            <TextField fullWidth label="Contact site" name="contact_site" value={formData.contact_site} onChange={handleChange} />
            <TextField fullWidth label="Téléphone contact site" name="tel_contact_site" value={formData.tel_contact_site} onChange={handleChange} />
            <TextField fullWidth label="Accès site" name="acces" value={formData.acces} onChange={handleChange} />
            <TextField fullWidth multiline rows={3} label="Informations générales" name="info_generale" value={formData.info_generale} onChange={handleChange} />
            <Stack spacing={2} direction={{ xs: 'column', sm: 'row' }}>
              <TextField fullWidth label="Adresse" name="adresse_site" value={formData.adresse_site} onChange={handleChange} />
              <TextField fullWidth label="Code Postal" name="code_postal" value={formData.code_postal || ''} onChange={handleChange} />
            </Stack>
            <Stack spacing={2} direction={{ xs: 'column', sm: 'row' }}>
              <TextField fullWidth label="Ville" name="ville" value={formData.ville || ''} onChange={handleChange} />
              <TextField fullWidth label="Pays" name="pays" value={formData.pays || ''} onChange={handleChange} />
            </Stack>
          </Stack>
        );
      case 2:
        return (
          <Stack spacing={2}>
            <Stack spacing={2} direction={{ xs: 'column', sm: 'row' }}>
              <TextField fullWidth label="Contact facturation" name="contact_facturation" value={formData.contact_facturation} onChange={handleChange} />
              <TextField fullWidth label="Email facturation" name="email_facturation" value={formData.email_facturation} onChange={handleChange} />
              <TextField fullWidth label="Tel facturation" name="tel_facturation" value={formData.tel_facturation} onChange={handleChange} />
              <TextField fullWidth label="Adresse facturation" name="adresse_facturation" value={formData.adresse_facturation} onChange={handleChange} />
            </Stack>
            <TextField fullWidth multiline rows={3} label="Infos facturation" name="info_facturation" value={formData.info_facturation} onChange={handleChange} />
          </Stack>
        );
      case 3:
        const fullAddress = `${formData.adresse_site}, ${formData.code_postal} ${formData.ville}, ${formData.pays}`;
        return (
          <Stack spacing={2}>
            <AdresseAutoComplete
              value={fullAddress}
              onSelect={(addr, lat, lng) => {
                setFormData(prev => ({
                  ...prev,
                  adresse_nominatim: addr,
                  adresse_lat: lat,
                  adresse_lng: lng
                }));
                setMapCenter([lat, lng]);
              }}
            />
            <Typography variant="body2" color="textSecondary">
              🗺️ Si ladresse exacte ne correspond pas à une suggestion, vous pouvez cliquer sur la carte ci-dessous pour positionner le point manuellement.
            </Typography>
            <ClickableMap
            lat={mapCenter[0]}
            lng={mapCenter[1]}
            onUpdate={(lat, lng) => {
              setFormData(prev => ({ ...prev, adresse_lat: lat, adresse_lng: lng }));
              setMapCenter([lat, lng]); // pour recenter dynamiquement
            }}
          />
            <TextField
              fullWidth
              label="Point GPS (optionnel)"
              name="point_gps"
              value={formData.point_gps}
              onChange={handleChange}
              placeholder="47.743816, 7.341296"
              helperText="Coordonnées copiées depuis Google Maps (utilisées en priorité pour la navigation)"
            />
          </Stack>
        );
      case 4:
        return (
          <Stack spacing={2} direction={{ xs: 'column', sm: 'row' }}>
            <TextField fullWidth type="number" label="5L" name="nb_seaux_theorique_5l" value={formData.nb_seaux_theorique_5l} onChange={handleChange} />
            <TextField fullWidth type="number" label="22L" name="nb_seaux_theorique_22l" value={formData.nb_seaux_theorique_22l} onChange={handleChange} />
            <TextField fullWidth type="number" label="120L" name="nb_seaux_theorique_120l" value={formData.nb_seaux_theorique_120l} onChange={handleChange} />
            <TextField fullWidth type="number" label="CA théorique" name="chiffre_affaire_theorique" value={formData.chiffre_affaire_theorique} onChange={handleChange} />
          </Stack>
        );
      case 5:
        return (
          <Typography variant="body2" color="textSecondary">
            📅 La saisie des horaires de collecte est à faire après création depuis la fiche client.
          </Typography>
        );
      default:
        return <Typography>Étape inconnue</Typography>;
    }
  };

  return (
    <ThemeProvider theme={theme}>
      <Box className="absolute top-0 inset-0 z-20 bg-black bg-opacity-40 overflow-auto">
        <Box className="relative m-auto bg-white p-6 rounded-lg max-w-4xl mt-10 shadow-lg">
          <XMarkIcon className="w-6 h-6 text-black absolute top-2 right-2 cursor-pointer" onClick={onClose} />
          <Stepper activeStep={activeStep} alternativeLabel>
            {steps.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
          <Box mt={4}>{renderStepContent(activeStep)}</Box>
          <Box mt={4} display="flex" justifyContent="space-between">
            <Button disabled={activeStep === 0} onClick={() => setActiveStep(prev => prev - 1)}>Retour</Button>
            {activeStep === steps.length - 1 ? (
              <Button variant="contained" color="primary" onClick={handleSubmit} disabled={isSubmitting}>
                {isSubmitting ? 'Enregistrement en cours...' : 'Enregistrer'}
              </Button>
            ) : (
              <Button variant="contained" onClick={() => setActiveStep(prev => prev + 1)}>Suivant</Button>
            )}
          </Box>
        </Box>
      </Box>
    </ThemeProvider>
  );
};

export default NewClientStepperForm;
