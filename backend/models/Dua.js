const mongoose = require('mongoose');

const TriggerRuleSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['weather', 'speed', 'geofence', 'time'],
      required: true,
    },
    weatherConditions: {
      type: [String],
      default: [],
    },
    minWindMph: {
      type: Number,
      default: null,
    },
    minSpeedMph: {
      type: Number,
      default: null,
    },
    placeType: {
      type: String,
      default: null,
    },
    geofenceEvent: {
      type: String,
      enum: ['enter', 'exit', null],
      default: 'enter',
    },
    radiusMeters: {
      type: Number,
      default: null,
    },
    timeWindow: {
      type: String,
      enum: ['morning', 'evening', 'both', null],
      default: null,
    },
  },
  { _id: false }
);

const DuaSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
    },
    title: {
      type: String,
      required: true,
    },
    arabic: {
      type: String,
      required: true,
    },
    transliteration: {
      type: String,
      required: true,
    },
    translation: {
      type: String,
      required: true,
    },
    reference: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ['weather', 'movement', 'location', 'time'],
      required: true,
    },
    priority: {
      type: Number,
      default: 1,
    },
    triggerRule: {
      type: TriggerRuleSchema,
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Dua', DuaSchema);