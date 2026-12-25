import { Types } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function isObjectIdString(value: unknown): value is string {
  return typeof value === 'string' && Types.ObjectId.isValid(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) {
    throw httpError('Activity details are required', 400);
  }

  const { userId, teamId, type, minutes } = input;
  if (
    typeof userId !== 'string' || !Types.ObjectId.isValid(userId) ||
    typeof teamId !== 'string' || !Types.ObjectId.isValid(teamId) ||
    typeof type !== 'string' || type.trim().length === 0 ||
    typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1
  ) {
    throw httpError('Activity details are invalid', 400);
  }

  const [user, team] = await Promise.all([
    User.findById(userId).select('_id'),
    Team.findById(teamId).select('_id'),
  ]);
  if (!user || !team) {
    throw httpError('Activity user or team was not found', 404);
  }

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) {
    throw httpError('Team details are required', 400);
  }

  const { name, mascot } = input;
  const requestedMembers = input.members === undefined ? [] : input.members;
  if (
    typeof name !== 'string' || name.trim().length === 0 ||
    typeof mascot !== 'string' || mascot.trim().length === 0 ||
    !Array.isArray(requestedMembers) || !requestedMembers.every(isObjectIdString)
  ) {
    throw httpError('Team details are invalid', 400);
  }

  const memberIds = [...new Set(requestedMembers.filter(isObjectIdString))];
  if (memberIds.length > 0) {
    const existingMembers = await User.countDocuments({ _id: { $in: memberIds } });
    if (existingMembers !== memberIds.length) {
      throw httpError('One or more team members were not found', 404);
    }
  }

  return Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: memberIds,
  });
}

export async function getLeaderboard() {
  const teams = await Team.aggregate<{ teamName: string; totalPoints: number }>([
    {
      $lookup: {
        from: Activity.collection.name,
        localField: '_id',
        foreignField: 'team',
        as: 'activities',
      },
    },
    {
      $project: {
        _id: 0,
        teamName: '$name',
        totalPoints: { $sum: '$activities.points' },
      },
    },
    { $sort: { totalPoints: -1, teamName: 1 } },
  ]);

  return teams.map(({ teamName, totalPoints }, index) => ({
    teamName,
    totalPoints,
    rank: index + 1,
  }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw httpError('User was not found', 404);
  }

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const focusOrder = [...new Set(
    [user.fitnessGoal, recentActivity?.type]
      .filter((focus): focus is string => typeof focus === 'string' && focus.trim().length > 0),
  )];
  const workouts = await Workout.find({ focus: { $in: focusOrder } }).lean();
  workouts.sort((left, right) => focusOrder.indexOf(left.focus) - focusOrder.indexOf(right.focus));

  return workouts.map((workout) => ({
    ...workout,
    reason: workout.focus === user.fitnessGoal
      ? `Recommended for your ${user.fitnessGoal} goal${recentActivity ? ` and recent ${recentActivity.type} activity` : ''}.`
      : `Recommended based on your recent ${recentActivity?.type ?? 'fitness'} activity.`,
  }));
}

export { User };
