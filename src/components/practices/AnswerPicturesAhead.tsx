import { Images } from '@/assets';
import { useDesign } from '@/services';
import { Image, Platform, View } from 'react-native';

/**
 * The two pictures a kids answer can get, loaded with the first question. In a
 * browser each is a file that is asked for when it is first drawn, and a child
 * may lose the connection in the middle of a quiz. Kept on the page, unseen,
 * for as long as the questions are, so the browser does not forget them.
 *
 * Nothing in the installed app, which has them on the device, and nothing in
 * corporate, which shows neither.
 */
export default function AnswerPicturesAhead() {
  const { isCorporate } = useDesign();
  if (isCorporate || Platform.OS !== 'web') return null;
  return (
    <View style={{ display: 'none' }}>
      <Image source={Images.WellDone} />
      <Image source={Images.TryAgain} />
    </View>
  );
}
