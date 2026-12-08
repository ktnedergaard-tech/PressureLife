# Native iOS (App Store) og Apple Health

Apple HealthKit kan kun tilgås fra en native iOS-app. PWA'en er bygget, så den samme kode kan pakkes med **Capacitor**:

```bash
npm i @capacitor/core @capacitor/ios && npx cap init "PressureLife AI" dk.pressurelife.app --web-dir dist
npm run build && npx cap add ios && npx cap open ios
```

## Plugin-kontrakt
`src/native/health.ts` forventer et Capacitor-plugin ved navn **`PressureLifeHealth`** med:
`isAvailable()`, `requestAuthorization({read, write})`, `query({types, startDate, endDate})`, `writeBloodPressure(...)`.
Når pluginet findes, skifter Apple Health / Apple Watch automatisk fra "Kræver iOS-app" til "Klar til at forbinde" – UI og datamapping (`mapHealthSamples`) er allerede implementeret.

## Swift-skitse
```swift
@objc(PressureLifeHealth) public class PressureLifeHealth: CAPPlugin {
  let store = HKHealthStore()
  @objc func requestAuthorization(_ call: CAPPluginCall) {
    let read: Set<HKObjectType> = [
      HKCorrelationType(.bloodPressure), HKQuantityType(.bloodPressureSystolic), HKQuantityType(.bloodPressureDiastolic),
      HKQuantityType(.heartRate), HKQuantityType(.restingHeartRate), HKQuantityType(.heartRateVariabilitySDNN),
      HKCategoryType(.sleepAnalysis), HKQuantityType(.stepCount), HKObjectType.workoutType(),
      HKQuantityType(.bodyMass), HKQuantityType(.activeEnergyBurned), HKQuantityType(.appleExerciseTime)]
    store.requestAuthorization(toShare: [HKQuantityType(.bloodPressureSystolic), HKQuantityType(.bloodPressureDiastolic)], read: read) { ok, _ in
      call.resolve(["granted": ok]) }
  }
  // query: HKSampleQuery / HKStatisticsCollectionQuery pr. type → [{type, date, value, systolic?, diastolic?, start?, end?}]
}
```
Husk `NSHealthShareUsageDescription` / `NSHealthUpdateUsageDescription` i Info.plist og HealthKit-capability.

OMRON connect, Garmin Connect, Hume og Withings kan alle skrive til Apple Health – derfor dækker HealthKit-integrationen også disse enheder i iOS-appen.

LiDAR til portionsestimering: i iOS-appen kan ARKit-dybdedata (`sceneDepth`) sendes med som `depth` til `meal-analyze` (parameteren er allerede understøttet).
