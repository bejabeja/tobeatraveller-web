import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CoverPhotoCard } from '../screens/itinerary/TripFormScreen';

export const PhotoPickerCard = ({ photoUri, onChange }) => {
  const { t } = useTranslation();

  const pickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(t('createItinerary.permissionNeeded'), t('createItinerary.permissionDesc'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true, aspect: [16, 9], quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]) onChange(result.assets[0].uri);
  };

  return <CoverPhotoCard uri={photoUri} onPick={pickPhoto} />;
};
