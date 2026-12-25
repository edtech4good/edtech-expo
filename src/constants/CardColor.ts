import { Images } from '@/assets';
import { Colors } from '@/themes';
import { ImageRequireSource } from 'react-native';

interface CardColorProps {
  background: string;
  foreground?: string;
  primary: string;
  image: ImageRequireSource;
}

export const DashboardCardColors = [
  {
    foreground: Colors.cards[0].primary,
    background: Colors.cards[0].light,
    primary: Colors.cards[0].highlight,
    image: Images.CharacterOne,
  },
  {
    foreground: Colors.cards[1].primary,
    background: Colors.cards[1].light,
    primary: Colors.cards[1].highlight,
    image: Images.CharacterTwo,
  },
  {
    foreground: Colors.cards[2].primary,
    background: Colors.cards[2].light,
    primary: Colors.cards[2].highlight,
    image: Images.CharacterThree,
  },
  {
    foreground: Colors.cards[3].primary,
    background: Colors.cards[3].light,
    primary: Colors.cards[3].highlight,
    image: Images.CharacterFour,
  },
  {
    foreground: Colors.cards[4].primary,
    background: Colors.cards[4].light,
    primary: Colors.cards[4].highlight,
    image: Images.CharacterFive,
  },
  {
    foreground: Colors.cards[5].primary,
    background: Colors.cards[5].light,
    primary: Colors.cards[5].highlight,
    image: Images.CharacterSix,
  },
] as Array<CardColorProps>;

/** The tints of the module and lesson cards, by position. Their pictures are the two lists below. */
export const ProgressCardColors = [
  {
    background: Colors.cards[0].light,
    primary: Colors.cards[0].highlight,
  },
  {
    background: Colors.cards[1].light,
    primary: Colors.cards[1].highlight,
  },
  {
    background: Colors.cards[2].light,
    primary: Colors.cards[2].highlight,
  },
  {
    background: Colors.cards[3].light,
    primary: Colors.cards[3].highlight,
  },
  {
    background: Colors.cards[4].light,
    primary: Colors.cards[4].highlight,
  },
  {
    background: Colors.cards[5].light,
    primary: Colors.cards[5].highlight,
  },
] as Array<Omit<CardColorProps, 'image'>>;

/**
 * The pictures of the module cards (a school bag and the animal it belongs to)
 * and of the lesson cards (an animal busy with one thing). They are two lists
 * with nothing in common, so a module never looks like a lesson.
 *
 * A card takes its picture by its position. Keep the order: animals of about
 * the same colour stand as far apart as they can, because cards one, two or
 * three places apart end up next to each other (see kidsGrid).
 *
 * The drawings and how to export them: src/assets/images/learning/README.md.
 */
export const ModulePictures = [
  Images.ModuleTiger,
  Images.ModuleRabbit,
  Images.ModuleElephant,
  Images.ModuleDog,
  Images.ModuleLion,
  Images.ModuleBear,
] as Array<ImageRequireSource>;

export const LessonPictures = [
  Images.LessonBook,
  Images.LessonPencil,
  Images.LessonBeads,
  Images.LessonGlobe,
  Images.LessonBlocks,
  Images.LessonPaint,
  Images.LessonLeaf,
  Images.LessonSlate,
] as Array<ImageRequireSource>;
